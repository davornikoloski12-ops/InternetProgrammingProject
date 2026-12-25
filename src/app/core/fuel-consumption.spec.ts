import { analyzeConsumption } from './fuel-consumption';
import { fill } from './test-fixtures';

describe('analyzeConsumption (algorithm A)', () => {
  it('measures consumption between two full tanks', () => {
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), fill('2026-01-15', 100800, 40)]);
    expect(r.segments.length).toBe(1);
    expect(r.segments[0].consumption).toBe(5);
    expect(r.segments[0].reliable).toBeTrue();
    expect(r.average).toBe(5);
  });

  it('adds partial fills to the next full tank', () => {
    const r = analyzeConsumption([
      fill('2026-01-01', 100000, 40),
      fill('2026-01-08', 100300, 15, false),
      fill('2026-01-15', 100800, 25),
    ]);
    expect(r.segments.length).toBe(1);
    expect(r.segments[0].liters).toBe(40);
    expect(r.segments[0].partials).toBe(1);
    expect(r.segments[0].consumption).toBe(5);
  });

  it('ignores a partial fill before the first full tank', () => {
    const partial = fill('2026-01-01', 99800, 20, false);
    const r = analyzeConsumption([partial, fill('2026-01-03', 100000, 30), fill('2026-01-15', 100800, 40)]);
    expect(r.ignoredIds).toContain(partial.id);
    expect(r.issues.some((i) => i.code === 'before-first-full')).toBeTrue();
    expect(r.segments[0].consumption).toBe(5);
  });

  it('accepts unsorted input', () => {
    const r = analyzeConsumption([fill('2026-01-15', 100800, 40), fill('2026-01-01', 100000, 40)]);
    expect(r.segments[0].consumption).toBe(5);
  });

  it('marks a segment unreliable when a fill-up is clearly missing', () => {
    // 2,500 km on one 66 L tank would need < 2.7 L/100km – impossible for this car.
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), fill('2026-02-20', 102500, 45)]);
    expect(r.segments[0].reliable).toBeFalse();
    expect(r.segments[0].reasons[0]).toContain('missing');
    expect(r.average).toBeNull();
  });

  it('marks an unrealistically high value unreliable', () => {
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), fill('2026-01-05', 100300, 40)]);
    expect(r.segments[0].consumption).toBeCloseTo(13.33, 1);
    expect(r.segments[0].reliable).toBeFalse();
  });

  it('flags a fill-up larger than the tank', () => {
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), fill('2026-01-20', 101500, 80)], { tankLiters: 66 });
    expect(r.issues.some((i) => i.code === 'over-capacity')).toBeTrue();
    expect(r.segments[0].reliable).toBeFalse();
  });

  it('ignores a receipt typed in twice', () => {
    const a = fill('2026-01-15', 100800, 40);
    const dup = { ...a, id: 'dup' };
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), a, dup]);
    expect(r.ignoredIds).toContain('dup');
    expect(r.segments.length).toBe(1);
  });

  it('skips a record whose odometer goes backwards and keeps the chain', () => {
    const typo = fill('2026-01-10', 10050, 20, false); // missing digit
    const r = analyzeConsumption([fill('2026-01-01', 100000, 40), typo, fill('2026-01-15', 100800, 40)]);
    expect(r.issues.find((i) => i.recordId === typo.id)?.code).toBe('odometer-backwards');
    expect(r.segments.length).toBe(1);
    expect(r.segments[0].consumption).toBe(5);
  });

  it('averages only reliable segments, weighted by distance', () => {
    const r = analyzeConsumption([
      fill('2026-01-01', 100000, 40),
      fill('2026-01-15', 100800, 40), // 5.0 over 800 km
      fill('2026-01-25', 101300, 30), // 6.0 over 500 km
      fill('2026-03-01', 104000, 40), // missing fill-up → unreliable
    ]);
    expect(r.reliableCount).toBe(2);
    expect(r.unreliableCount).toBe(1);
    expect(r.average).toBe(5.38); // (40 + 30) / 1300 * 100
  });

  it('returns no average for an empty log', () => {
    const r = analyzeConsumption([]);
    expect(r.segments).toEqual([]);
    expect(r.average).toBeNull();
  });
  it('marks only a reading typed too high, not the correct ones after it', () => {
    const typo = fill('2026-01-10', 1008000, 40); // should have been 100,800
    const r = analyzeConsumption([
      fill('2026-01-01', 100000, 40),
      typo,
      fill('2026-01-20', 101600, 40),
      fill('2026-02-01', 102400, 40),
    ]);
    const flagged = r.issues.filter((i) => i.code === 'odometer-backwards').map((i) => i.recordId);
    expect(flagged).toEqual([typo.id]); // only the typo is marked
    expect(r.segments.length).toBe(2);  // the correct fill-ups still form 2 segments
  });
});
