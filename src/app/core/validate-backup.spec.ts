import { SCHEMA_VERSION } from './models';
import { validateBackup } from './validate-backup';
import { fill, passat, schedule, service } from './test-fixtures';

function backup(patch: Record<string, unknown> = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    vehicles: [passat],
    maintenance: [service('Oil Change', '2026-01-01', 100000)],
    fuel: [fill('2026-01-10', 100500, 40)],
    odometer: [],
    schedules: [schedule('Oil Change', 15000, 12)],
    settings: { currency: 'EUR', dueSoonKm: 1000, dueSoonDays: 30 },
    ...patch,
  };
}

describe('validateBackup', () => {
  it('accepts a valid export', () => {
    const r = validateBackup(JSON.stringify(backup()));
    expect(r.ok).toBeTrue();
    expect(r.counts.fuel).toBe(1);
    expect(r.data?.vehicles[0].id).toBe('passat');
  });

  it('refuses text that is not JSON', () => {
    const r = validateBackup('not json');
    expect(r.ok).toBeFalse();
    expect(r.errors[0]).toContain('not valid JSON');
  });

  it('refuses an unknown schema version', () => {
    expect(validateBackup(JSON.stringify(backup({ schemaVersion: 99 }))).ok).toBeFalse();
  });

  it('lists every wrong field', () => {
    const bad = backup({ fuel: [{ ...fill('2026-01-10', 100500, 40), liters: 'forty', fullTank: 'yes' }] });
    const r = validateBackup(JSON.stringify(bad));
    expect(r.ok).toBeFalse();
    expect(r.errors).toContain('fuel #1: "liters" must be a number ≥ 0.');
    expect(r.errors).toContain('fuel #1: "fullTank" must be true or false.');
  });

  it('refuses records that point to a missing vehicle', () => {
    const r = validateBackup(JSON.stringify(backup({ fuel: [{ ...fill('2026-01-10', 100500, 40), vehicleId: 'ghost' }] })));
    expect(r.errors.some((e) => e.includes('"ghost" does not exist'))).toBeTrue();
  });

  it('refuses duplicate ids', () => {
    const f = fill('2026-01-10', 100500, 40);
    const r = validateBackup(JSON.stringify(backup({ fuel: [f, { ...f, date: '2026-01-11', mileage: 100600 }] })));
    expect(r.errors.some((e) => e.includes('duplicate id'))).toBeTrue();
  });

  it('refuses an odometer that goes backwards', () => {
    const r = validateBackup(JSON.stringify(backup({ fuel: [fill('2026-01-10', 90000, 40)] })));
    expect(r.errors.some((e) => e.includes('odometer goes backwards'))).toBeTrue();
  });

  it('refuses invalid dates', () => {
    const r = validateBackup(JSON.stringify(backup({ maintenance: [{ ...service('Oil Change', '14.03.2026', 100000) }] })));
    expect(r.errors[0]).toContain('must be a date');
  });
});
