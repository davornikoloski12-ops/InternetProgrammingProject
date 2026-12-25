/**
 * Finds odometer typos.
 *
 * In date order, the odometer can only go up. If one reading is typed too high,
 * comparing each reading with the highest one so far would mark all the correct
 * readings after it as wrong.
 *
 * Instead we keep the LONGEST chain of readings that never goes down. Those
 * readings agree with each other. Only the readings outside that chain are typos.
 *
 * Input: mileages sorted by date. Output: the positions (indexes) of the typos.
 */
export function findOdometerTypos(mileages: number[]): Set<number> {
  const n = mileages.length;
  if (n < 2) return new Set();

  // best[i] = length of the longest chain that ends at reading i
  // prev[i] = the reading before i in that chain (-1 = chain starts at i)
  const best = new Array<number>(n).fill(1);
  const prev = new Array<number>(n).fill(-1);
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < i; j++) {
      if (mileages[j] <= mileages[i] && best[j] + 1 > best[i]) {
        best[i] = best[j] + 1;
        prev[i] = j;
      }
    }
  }

  // Find where the longest chain ends, then walk back through it.
  let end = 0;
  for (let i = 1; i < n; i++) if (best[i] >= best[end]) end = i;
  const keep = new Set<number>();
  for (let i = end; i !== -1; i = prev[i]) keep.add(i);

  // Everything not in the chain is a typo.
  const typos = new Set<number>();
  for (let i = 0; i < n; i++) if (!keep.has(i)) typos.add(i);
  return typos;
}