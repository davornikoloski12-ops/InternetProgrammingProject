import { ConsumptionSegment } from './fuel-consumption';

/**
 * ALGORITHM C – spotting anomalies in consumption and cost per km.
 *
 * Each reliable segment is compared with the segments BEFORE it (what was "normal" at that time).
 * Normal range = median ± a robust spread (MAD, median absolute deviation), so one odd value
 * in the history doesn't move the baseline much. A segment is flagged when it is clearly above
 * that range, and the reason says whether consumption or the fuel price caused the jump.
 */

export interface Anomaly {
  segment: ConsumptionSegment;
  metric: 'consumption' | 'cost-per-km';
  value: number;
  baseline: number;
  /** +0.18 = 18% above normal */
  change: number;
  reason: string;
}

export interface AnomalyOptions {
  /** Need at least this many earlier reliable segments before judging. */
  minHistory: number;
  /** Compare with at most this many earlier segments (recent normal). */
  maxHistory: number;
  /** A value must be at least this share above the median (0.15 = 15%). */
  minRelativeRise: number;
  /** ...and above median + k × robust spread. */
  k: number;
}

const DEFAULTS: AnomalyOptions = { minHistory: 4, maxHistory: 10, minRelativeRise: 0.15, k: 3 };

export function detectAnomalies(segments: ConsumptionSegment[], options: Partial<AnomalyOptions> = {}): Anomaly[] {
  const opt = { ...DEFAULTS, ...options };
  const reliable = segments
    .filter((s) => s.reliable && s.consumption !== null && s.costPerKm !== null)
    .sort((a, b) => a.toMileage - b.toMileage);

  const result: Anomaly[] = [];
  for (let i = opt.minHistory; i < reliable.length; i++) {
    const seg = reliable[i];
    const history = reliable.slice(Math.max(0, i - opt.maxHistory), i);

    const cons = check(seg.consumption!, history.map((h) => h.consumption!), opt);
    const cpk = check(seg.costPerKm!, history.map((h) => h.costPerKm!), opt);

    if (cons) {
      result.push({
        segment: seg, metric: 'consumption', value: seg.consumption!, baseline: cons.median, change: cons.change,
        reason: `Consumption rose ${pct(cons.change)} to ${seg.consumption!.toFixed(1)} L/100km (normal ≈ ${cons.median.toFixed(1)}). Possible causes: more city driving, winter, tyre pressure, a technical problem.`,
      });
    } else if (cpk) {
      // Cost per km is up but consumption is normal → it's the fuel price.
      const priceNow = seg.cost / seg.liters;
      const priceBefore = median(history.map((h) => h.cost / h.liters));
      result.push({
        segment: seg, metric: 'cost-per-km', value: seg.costPerKm!, baseline: cpk.median, change: cpk.change,
        reason: `Cost per km rose ${pct(cpk.change)} while consumption stayed normal – the fuel price went from about ${priceBefore.toFixed(2)} to ${priceNow.toFixed(2)} per litre.`,
      });
    }
  }
  return result;
}

function check(value: number, history: number[], opt: AnomalyOptions) {
  const med = median(history);
  const spread = 1.4826 * median(history.map((h) => Math.abs(h - med))); // MAD scaled to ≈ standard deviation
  const change = (value - med) / med;
  if (change >= opt.minRelativeRise && value > med + opt.k * spread) return { median: med, change };
  return null;
}

export function median(values: number[]): number {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
