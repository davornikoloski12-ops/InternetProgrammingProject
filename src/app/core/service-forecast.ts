import { addDays, addMonths, daysBetween } from './date-utils';
import { MaintenanceRecord, ServiceSchedule, Vehicle } from './models';
import { findOdometerTypos } from './odometer';

/**
 * ALGORITHM B – predicting the next service date.
 *
 * Services are due by km OR by time, whichever comes first. A km limit is turned into a date by
 * estimating how much the car is actually driven (km per day) from the dated odometer readings
 * (fill-ups, services and manual readings). The forecast updates as soon as a new reading arrives.
 */

export interface Reading {
  date: string;
  mileage: number;
}

export interface DrivingEstimate {
  /** km/day used for forecasts (null = not enough data). */
  kmPerDay: number | null;
  /** km/day over the recent window. */
  recentKmPerDay: number | null;
  /** km/day over the whole history. */
  longTermKmPerDay: number | null;
  basis: 'recent' | 'long-term' | 'none';
  /** Latest real reading. */
  last: Reading | null;
  /** Odometer estimated for today: last reading + km/day × days since. */
  estimatedMileage: number | null;
  readingsUsed: number;
}

export interface DrivingOptions {
  /** How many days back count as "recent driving". */
  windowDays: number;
  /** The recent rate is only trusted if its readings span at least this many days. */
  minSpanDays: number;
}

const DRIVING_DEFAULTS: DrivingOptions = { windowDays: 90, minSpanDays: 21 };

export function estimateDriving(readings: Reading[], today: string, options: Partial<DrivingOptions> = {}): DrivingEstimate {
  const opt = { ...DRIVING_DEFAULTS, ...options };
  // Clean: only readings up to today, sorted, and drop odometer typos.
  const sorted = readings
    .filter((r) => r.date <= today && r.mileage >= 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.mileage - b.mileage);
  // Drop odometer typos: keep the longest chain of readings that only goes up.
  const typos = findOdometerTypos(sorted.map((r) => r.mileage));
  const clean = sorted.filter((_, i) => !typos.has(i));

  const none: DrivingEstimate = {
    kmPerDay: null, recentKmPerDay: null, longTermKmPerDay: null, basis: 'none',
    last: clean.at(-1) ?? null, estimatedMileage: clean.at(-1)?.mileage ?? null, readingsUsed: clean.length,
  };
  if (clean.length < 2) return none;

  const first = clean[0];
  const last = clean[clean.length - 1];
  const totalDays = daysBetween(first.date, last.date);
  const longTerm = totalDays >= opt.minSpanDays ? (last.mileage - first.mileage) / totalDays : null;

  // Recent: from the oldest reading inside the window to the last one. If those are too close together,
  // stretch back to the newest reading before the window.
  const windowStart = addDays(last.date, -opt.windowDays);
  const inWindow = clean.filter((r) => r.date >= windowStart);
  const before = clean.filter((r) => r.date < windowStart).at(-1);
  const from = daysBetween(inWindow[0].date, last.date) >= opt.minSpanDays ? inWindow[0] : (before ?? inWindow[0]);
  const recentDays = daysBetween(from.date, last.date);
  const recent = recentDays >= opt.minSpanDays ? (last.mileage - from.mileage) / recentDays : null;

  const kmPerDay = recent ?? longTerm;
  if (kmPerDay === null) return none;

  const sinceLast = Math.max(0, daysBetween(last.date, today));
  return {
    kmPerDay,
    recentKmPerDay: recent,
    longTermKmPerDay: longTerm,
    basis: recent !== null ? 'recent' : 'long-term',
    last,
    estimatedMileage: Math.round(last.mileage + kmPerDay * sinceLast),
    readingsUsed: clean.length,
  };
}

export type ForecastStatus = 'overdue' | 'due-soon' | 'ok';

export interface ServiceForecast {
  schedule: ServiceSchedule;
  vehicle: Vehicle;
  /** Where the countdown starts: the last record of this service, the last scheduled service before we
   *  bought the car (assumed done by the previous owner), or the car when new. */
  baseline: { date: string; mileage: number; fromRecord: boolean; beforePurchase: boolean };
  dueMileage: number | null;
  /** Remaining km based on the estimated odometer today. */
  remainingKm: number | null;
  /** Date the km limit is expected to be reached (null if no km limit or no driving data). */
  kmDueDate: string | null;
  /** Earliest / latest date for the km limit, from the spread between recent and long-term driving. */
  kmDueRange: [string, string] | null;
  /** Date the time limit is reached. */
  timeDueDate: string | null;
  /** The earlier of the two. */
  dueDate: string | null;
  cause: 'km' | 'time' | 'unknown';
  remainingDays: number | null;
  status: ForecastStatus;
  /** 0–100, how much of the interval is used up. */
  progress: number;
  message: string;
}

export function forecastService(
  schedule: ServiceSchedule,
  vehicle: Vehicle,
  records: MaintenanceRecord[],
  driving: DrivingEstimate,
  today: string,
  dueSoon = { km: 1000, days: 30 },
): ServiceForecast {
  const last = lastRecordOf(schedule, records);
  const pre = last ? null : beforePurchase(schedule, vehicle);
  const baseline = last
    ? { date: last.date, mileage: last.mileage, fromRecord: true, beforePurchase: false }
    : {
        date: pre?.date ?? vehicle.firstRegistration,
        mileage: pre?.mileage ?? 0,
        fromRecord: false,
        beforePurchase: !!(pre && (pre.mileage > 0 || pre.date !== vehicle.firstRegistration)),
      };

  // The first interval only applies while counting from the new car.
  const fromNewKm = !last && baseline.mileage === 0;
  const fromNewTime = !last && baseline.date === vehicle.firstRegistration;
  const km = (fromNewKm && schedule.firstIntervalKm) || schedule.intervalKm;
  const months = (fromNewTime && schedule.firstIntervalMonths) || schedule.intervalMonths;

  const odometer = Math.max(vehicle.currentMileage, driving.estimatedMileage ?? 0);

  let dueMileage: number | null = null;
  let remainingKm: number | null = null;
  let kmDueDate: string | null = null;
  let kmDueRange: [string, string] | null = null;
  let kmProgress = 0;
  if (km) {
    dueMileage = baseline.mileage + km;
    remainingKm = dueMileage - odometer;
    kmProgress = ((odometer - baseline.mileage) / km) * 100;
    if (driving.kmPerDay && driving.kmPerDay > 0) {
      kmDueDate = addDays(today, Math.round(remainingKm / driving.kmPerDay));
      const rates = [driving.recentKmPerDay, driving.longTermKmPerDay].filter((r): r is number => !!r && r > 0);
      if (rates.length === 2 && remainingKm > 0) {
        const fast = Math.max(...rates), slow = Math.min(...rates);
        kmDueRange = [addDays(today, Math.round(remainingKm / fast)), addDays(today, Math.round(remainingKm / slow))];
      }
    }
  }

  let timeDueDate: string | null = null;
  let timeProgress = 0;
  if (months) {
    timeDueDate = addMonths(baseline.date, months);
    timeProgress = (daysBetween(baseline.date, today) / Math.max(1, daysBetween(baseline.date, timeDueDate))) * 100;
  }

  let dueDate: string | null = null;
  let cause: ServiceForecast['cause'] = 'unknown';
  if (kmDueDate && (!timeDueDate || kmDueDate <= timeDueDate)) {
    dueDate = kmDueDate;
    cause = 'km';
  } else if (timeDueDate) {
    dueDate = timeDueDate;
    cause = 'time';
  }
  // Km limit already passed but no driving data to place it in time.
  if (remainingKm !== null && remainingKm < 0 && cause !== 'km') cause = 'km';

  const remainingDays = dueDate ? daysBetween(today, dueDate) : null;
  const overdue = (remainingKm !== null && remainingKm < 0) || (timeDueDate !== null && timeDueDate < today);
  const soon =
    (remainingKm !== null && remainingKm <= dueSoon.km) || (remainingDays !== null && remainingDays <= dueSoon.days);

  return {
    schedule,
    vehicle,
    baseline,
    dueMileage,
    remainingKm,
    kmDueDate,
    kmDueRange,
    timeDueDate,
    dueDate,
    cause,
    remainingDays,
    status: overdue ? 'overdue' : soon ? 'due-soon' : 'ok',
    progress: Math.min(100, Math.max(0, Math.max(kmProgress, timeProgress))),
    message: describe(remainingKm, timeDueDate, today, dueDate, cause, overdue),
  };
}

/**
 * For a car bought used with no record of this service: the last point on the manufacturer's schedule
 * (counted from new) at or before the purchase. We assume the previous owner kept to the schedule up to
 * then. Km and time are placed separately, e.g. timing belt every 210,000 km, car bought at 182,395 km
 * → nothing done before purchase, so the belt is due at 210,000 km.
 */
function beforePurchase(schedule: ServiceSchedule, vehicle: Vehicle): { date: string; mileage: number } | null {
  const { purchaseDate, purchaseMileage } = vehicle;
  if (!purchaseDate || purchaseMileage == null) return null;

  let mileage = 0;
  if (schedule.intervalKm) {
    const first = schedule.firstIntervalKm || schedule.intervalKm;
    if (purchaseMileage >= first) mileage = first + Math.floor((purchaseMileage - first) / schedule.intervalKm) * schedule.intervalKm;
  }

  let date = vehicle.firstRegistration;
  if (schedule.intervalMonths) {
    let next = addMonths(vehicle.firstRegistration, schedule.firstIntervalMonths || schedule.intervalMonths);
    for (let i = 1; next <= purchaseDate; i++) {
      date = next;
      next = addMonths(vehicle.firstRegistration, (schedule.firstIntervalMonths || schedule.intervalMonths) + i * schedule.intervalMonths);
    }
  }
  return { date, mileage };
}

function lastRecordOf(schedule: ServiceSchedule, records: MaintenanceRecord[]) {
  const type = schedule.serviceType.toLowerCase();
  return records
    .filter((r) => r.vehicleId === schedule.vehicleId && r.type.toLowerCase() === type)
    .sort((a, b) => b.date.localeCompare(a.date) || b.mileage - a.mileage)[0];
}

function describe(
  remainingKm: number | null,
  timeDue: string | null,
  today: string,
  dueDate: string | null,
  cause: ServiceForecast['cause'],
  overdue: boolean,
): string {
  const n = (x: number) => Math.abs(Math.round(x)).toLocaleString('en-GB');
  if (overdue) {
    const parts: string[] = [];
    if (remainingKm !== null && remainingKm < 0) parts.push(`${n(remainingKm)} km`);
    if (timeDue && timeDue < today) parts.push(`${n(daysBetween(timeDue, today))} days`);
    return `Overdue by ${parts.join(' and ')}`;
  }
  if (!dueDate) return remainingKm !== null ? `${n(remainingKm)} km left – add odometer readings to get a date` : 'No interval set';
  const when = new Date(dueDate + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `Due around ${when} (${cause === 'km' ? 'by km' : 'by time'})`;
}
