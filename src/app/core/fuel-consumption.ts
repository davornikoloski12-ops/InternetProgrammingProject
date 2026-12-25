import { FuelRecord } from './models';
import { findOdometerTypos } from './odometer';

/**
 * ALGORITHM A – fuel consumption from a messy, real fill-up log.
 *
 * Consumption can only be measured between two FULL tanks:
 *   consumption = litres put in after the first full tank, up to and including the next full tank
 *                 / km driven between those two full tanks * 100
 * Partial fills in between are added to the litres of that segment.
 *
 * Real logs are messy, so every segment is checked and labelled reliable or not, with reasons.
 * Pure function: no Angular, no dates of "today", easy to unit test.
 */

export interface ConsumptionOptions {
  /** Tank capacity in litres. A single fill-up larger than this is impossible. */
  tankLiters: number;
  /** Lowest believable consumption for this car (L/100km). */
  minPlausible: number;
  /** Highest believable consumption for this car (L/100km). */
  maxPlausible: number;
}

export const DEFAULT_OPTIONS: ConsumptionOptions = { tankLiters: 66, minPlausible: 3, maxPlausible: 12 };

export type RecordIssueCode = 'duplicate' | 'odometer-backwards' | 'over-capacity' | 'before-first-full';

export interface RecordIssue {
  recordId: string;
  code: RecordIssueCode;
  message: string;
}

export interface ConsumptionSegment {
  /** Full-tank fill-up the segment starts from. */
  fromId: string;
  /** Full-tank fill-up that closes the segment. */
  toId: string;
  fromMileage: number;
  toMileage: number;
  fromDate: string;
  toDate: string;
  distance: number;
  liters: number;
  cost: number;
  /** Number of partial fills inside the segment. */
  partials: number;
  consumption: number | null; // L/100km, null when distance <= 0
  costPerKm: number | null;
  reliable: boolean;
  reasons: string[];
}

export interface ConsumptionResult {
  segments: ConsumptionSegment[];
  issues: RecordIssue[];
  /** Distance-weighted average over reliable segments only. */
  average: number | null;
  reliableDistance: number;
  reliableCount: number;
  unreliableCount: number;
  /** Fill-ups (by id) that were not used at all (duplicates, before the first full tank). */
  ignoredIds: string[];
}

export function analyzeConsumption(
  records: FuelRecord[],
  options: Partial<ConsumptionOptions> = {},
): ConsumptionResult {
  const opt = { ...DEFAULT_OPTIONS, ...options };
  const issues: RecordIssue[] = [];
  const ignored = new Set<string>();

  // 1. Remove exact duplicates (same receipt typed in twice).
  const seen = new Map<string, string>();
  const unique: FuelRecord[] = [];
  for (const r of [...records].sort(byDateThenMileage)) {
    const key = `${r.date}|${r.mileage}|${r.liters}`;
    if (seen.has(key)) {
      issues.push({ recordId: r.id, code: 'duplicate', message: 'Same date, odometer and litres as another fill-up – ignored as a duplicate.' });
      ignored.add(r.id);
      continue;
    }
    seen.set(key, r.id);
    unique.push(r);
  }

    // 2. Odometer must never go down when going forward in time.
  //    Keep the longest chain of readings that only goes up; only the readings outside it are typos.
  const backwards = new Set<string>();
  const typos = findOdometerTypos(unique.map((r) => r.mileage));
  for (const i of typos) {
    const r = unique[i];
    backwards.add(r.id);
    issues.push({ recordId: r.id, code: 'odometer-backwards', message: `Odometer ${r.mileage} km doesn't fit the other readings in date order – probably a typo.` });
  }
  

  // 3. A single fill-up cannot be larger than the tank.
  const overCapacity = new Set<string>();
  for (const r of unique) {
    if (r.liters > opt.tankLiters * 1.03) {
      overCapacity.add(r.id);
      issues.push({ recordId: r.id, code: 'over-capacity', message: `${r.liters} L is more than the ${opt.tankLiters} L tank – check the receipt.` });
    }
  }

  // 4. Walk the log in odometer order (records with a backwards odometer can't be placed, so skip them).
  const ordered = unique.filter((r) => !backwards.has(r.id)).sort((a, b) => a.mileage - b.mileage || byDateThenMileage(a, b));
  const segments: ConsumptionSegment[] = [];
  let start: FuelRecord | null = null;
  let liters = 0;
  let cost = 0;
  let partials = 0;
  let pendingReasons: string[] = [];

  for (const r of ordered) {
    if (!start) {
      if (r.fullTank) {
        start = r;
      } else {
        ignored.add(r.id);
        issues.push({ recordId: r.id, code: 'before-first-full', message: 'Partial fill before the first full tank – there is no starting point to measure from.' });
      }
      continue;
    }

    liters += r.liters;
    cost += r.totalCost;
    if (overCapacity.has(r.id)) pendingReasons.push('Contains a fill-up larger than the tank.');

    if (!r.fullTank) {
      partials++;
      continue;
    }

    // r closes the segment
    const distance = r.mileage - start.mileage;
    const reasons = [...pendingReasons];
    let consumption: number | null = null;
    if (distance <= 0) {
      reasons.push('Odometer did not increase between the two full tanks.');
    } else {
      consumption = (liters / distance) * 100;
      // How far could the car possibly go? A full tank plus everything added, at the best plausible consumption.
      const maxRange = ((opt.tankLiters + liters - r.liters) / opt.minPlausible) * 100;
      if (distance > maxRange) {
        reasons.push(`${distance} km is further than the car can go on the fuel bought – a fill-up is probably missing.`);
      } else if (consumption < opt.minPlausible) {
        reasons.push(`${round1(consumption)} L/100km is unrealistically low – a fill-up is probably missing.`);
      } else if (consumption > opt.maxPlausible) {
        reasons.push(`${round1(consumption)} L/100km is unrealistically high – check for a wrong odometer or a tank that wasn't really full.`);
      }
    }

    segments.push({
      fromId: start.id,
      toId: r.id,
      fromMileage: start.mileage,
      toMileage: r.mileage,
      fromDate: start.date,
      toDate: r.date,
      distance,
      liters: round2(liters),
      cost: round2(cost),
      partials,
      consumption: consumption === null ? null : round2(consumption),
      costPerKm: distance > 0 ? cost / distance : null,
      reliable: reasons.length === 0,
      reasons,
    });

    start = r;
    liters = 0;
    cost = 0;
    partials = 0;
    pendingReasons = [];
  }

  const reliable = segments.filter((s) => s.reliable);
  const reliableDistance = reliable.reduce((t, s) => t + s.distance, 0);
  const reliableLiters = reliable.reduce((t, s) => t + s.liters, 0);

  return {
    segments,
    issues,
    average: reliableDistance > 0 ? round2((reliableLiters / reliableDistance) * 100) : null,
    reliableDistance,
    reliableCount: reliable.length,
    unreliableCount: segments.length - reliable.length,
    ignoredIds: [...ignored],
  };
}

function byDateThenMileage(a: FuelRecord, b: FuelRecord) {
  return a.date.localeCompare(b.date) || a.mileage - b.mileage;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
