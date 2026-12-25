/**
 * Which data should the app use when it starts?
 *
 * The app keeps a copy of the data in the browser (Local Storage), but the project file
 * public/data/real-records.json can change later (for example when new real records are committed).
 * Without a check, a browser that opened the site once would keep showing the old copy forever.
 *
 * So, next to the saved copy, we remember two fingerprints (hashes):
 *  - datasetHash:  which version of the project file the saved copy came from
 *  - pristineHash: what the saved copy looked like right after loading it (before any change by the user)
 *
 * Then on every start:
 *  - nothing saved yet                          → use the project file
 *  - the project file has not changed           → use the saved copy
 *  - the file changed, the user changed nothing → use the new project file
 *  - the file changed and the user changed data → ask the user, never overwrite silently
 * Pure functions: no Angular, easy to unit test.
 */

export type DatasetDecision = 'use-dataset' | 'use-saved' | 'ask';

export interface DatasetMeta {
  datasetHash: string;
  pristineHash: string;
}

/** Short fingerprint of a text (FNV-1a, 32 bit). The same text always gives the same hash. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function decideDataset(saved: string | null, meta: DatasetMeta | null, datasetText: string): DatasetDecision {
  if (!saved) return 'use-dataset';
  // Saved by an older version of the app, without fingerprints: we can't tell if the user changed anything.
  if (!meta) return 'ask';
  if (meta.datasetHash === hashText(datasetText)) return 'use-saved';
  if (hashText(saved) === meta.pristineHash) return 'use-dataset';
  return 'ask';
}

/** Reads the stored fingerprints; anything broken counts as "no fingerprints". */
export function parseMeta(text: string | null): DatasetMeta | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text);
    return typeof m?.datasetHash === 'string' && typeof m?.pristineHash === 'string' ? m : null;
  } catch {
    return null;
  }
}
