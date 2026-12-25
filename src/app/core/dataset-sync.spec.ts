import { decideDataset, hashText, parseMeta } from './dataset-sync';

describe('dataset sync (which data to use on start)', () => {
  const oldFile = '{"vehicles":[{"currentMileage":280000}]}';
  const newFile = '{"vehicles":[{"currentMileage":302628}]}';
  const savedUntouched = '{"saved":"copy of the old file"}';
  const savedChanged = '{"saved":"copy of the old file + a fill-up added by the user"}';
  const meta = { datasetHash: hashText(oldFile), pristineHash: hashText(savedUntouched) };

  it('gives the same hash for the same text and a different one for a different text', () => {
    expect(hashText(oldFile)).toBe(hashText(oldFile));
    expect(hashText(oldFile)).not.toBe(hashText(newFile));
  });

  it('uses the project file on the first visit', () => {
    expect(decideDataset(null, null, newFile)).toBe('use-dataset');
  });

  it('keeps the saved copy when the project file has not changed', () => {
    expect(decideDataset(savedChanged, meta, oldFile)).toBe('use-saved');
  });

  it('takes the new project file when the user changed nothing', () => {
    expect(decideDataset(savedUntouched, meta, newFile)).toBe('use-dataset');
  });

  it('asks before replacing data the user changed', () => {
    expect(decideDataset(savedChanged, meta, newFile)).toBe('ask');
  });

  it('asks when the copy was saved by an older version of the app (no fingerprints)', () => {
    expect(decideDataset(savedUntouched, null, newFile)).toBe('ask');
  });

  it('treats broken fingerprints as missing', () => {
    expect(parseMeta('not json')).toBeNull();
    expect(parseMeta('{"datasetHash":1}')).toBeNull();
    expect(parseMeta(JSON.stringify(meta))).toEqual(meta);
  });
});
