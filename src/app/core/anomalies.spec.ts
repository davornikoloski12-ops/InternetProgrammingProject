import { detectAnomalies, median } from './anomalies';
import { analyzeConsumption } from './fuel-consumption';
import { fill } from './test-fixtures';

/** Builds a log of full tanks, 800 km apart, with the given litres and prices. */
function log(liters: number[], prices: number[] = []) {
  let km = 100000;
  const day = (i: number) => `2026-${String(Math.floor(i / 2) + 1).padStart(2, '0')}-${i % 2 ? '20' : '05'}`;
  const records = [fill(day(0), km, 40)];
  liters.forEach((l, i) => {
    km += 800;
    records.push(fill(day(i + 1), km, l, true, prices[i] ?? 1.5));
  });
  return analyzeConsumption(records).segments;
}

describe('detectAnomalies (algorithm C)', () => {
  it('finds nothing in a normal log', () => {
    expect(detectAnomalies(log([40, 41, 39, 40, 40.5, 39.5]))).toEqual([]);
  });

  it('flags a sudden rise in consumption', () => {
    const a = detectAnomalies(log([40, 41, 39, 40, 52])); // 6.5 L/100km vs ≈ 5.0
    expect(a.length).toBe(1);
    expect(a[0].metric).toBe('consumption');
    expect(a[0].change).toBeCloseTo(0.3, 1);
    expect(a[0].reason).toContain('Consumption rose');
  });

  it('blames the fuel price when consumption is normal but cost per km jumps', () => {
    const a = detectAnomalies(log([40, 41, 39, 40, 40], [1.5, 1.5, 1.5, 1.5, 1.9]));
    expect(a.length).toBe(1);
    expect(a[0].metric).toBe('cost-per-km');
    expect(a[0].reason).toContain('fuel price');
  });

  it('does not judge without enough history', () => {
    expect(detectAnomalies(log([40, 41, 60]))).toEqual([]);
  });

  it('calculates the median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
