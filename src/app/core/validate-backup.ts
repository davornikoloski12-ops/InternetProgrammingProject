import { AppData, SCHEMA_VERSION } from './models';

/**
 * Validates an imported backup file before anything is replaced.
 * All-or-nothing: if there is a single error, the import is refused and every error is listed.
 */

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  data: AppData | null;
  counts: Record<'vehicles' | 'maintenance' | 'fuel' | 'odometer' | 'schedules', number>;
}

type Rule = 'string' | 'string?' | 'date' | 'number' | 'number>=0' | 'number?' | 'boolean';

const SHAPES: Record<string, Record<string, Rule>> = {
  vehicles: {
    id: 'string', make: 'string', model: 'string', year: 'number>=0', plate: 'string', fuelType: 'string',
    currentMileage: 'number>=0', firstRegistration: 'date', tankLiters: 'number>=0',
  },
  maintenance: { id: 'string', vehicleId: 'string', type: 'string', date: 'date', mileage: 'number>=0', cost: 'number>=0' },
  fuel: {
    id: 'string', vehicleId: 'string', date: 'date', mileage: 'number>=0', liters: 'number>=0',
    pricePerLiter: 'number>=0', totalCost: 'number>=0', fullTank: 'boolean',
  },
  odometer: { id: 'string', vehicleId: 'string', date: 'date', mileage: 'number>=0' },
  schedules: { id: 'string', vehicleId: 'string', serviceType: 'string', intervalKm: 'number?', intervalMonths: 'number?' },
};

const LIST_KEYS = ['vehicles', 'maintenance', 'fuel', 'odometer', 'schedules'] as const;

export function validateBackup(text: string): ValidationResult {
  const errors: string[] = [];
  const counts = { vehicles: 0, maintenance: 0, fuel: 0, odometer: 0, schedules: 0 };
  const fail = () => ({ ok: false, errors, data: null, counts });

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    errors.push('The file is not valid JSON.');
    return fail();
  }
  if (!isObject(raw)) {
    errors.push('The file must contain a JSON object.');
    return fail();
  }
  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    errors.push(`Unknown schemaVersion "${raw['schemaVersion']}" (expected ${SCHEMA_VERSION}).`);
  }

  for (const key of LIST_KEYS) {
    const list = raw[key];
    if (!Array.isArray(list)) {
      errors.push(`"${key}" is missing or is not a list.`);
      continue;
    }
    counts[key] = list.length;
    const ids = new Set<string>();
    list.forEach((item, i) => {
      const label = `${key} #${i + 1}`;
      if (!isObject(item)) {
        errors.push(`${label}: must be an object.`);
        return;
      }
      for (const [field, rule] of Object.entries(SHAPES[key])) {
        const problem = checkField(item[field], rule);
        if (problem) errors.push(`${label}: "${field}" ${problem}.`);
      }
      if (typeof item['id'] === 'string') {
        if (ids.has(item['id'])) errors.push(`${label}: duplicate id "${item['id']}".`);
        ids.add(item['id']);
      }
    });
  }
  if (errors.length) return fail();

  const data = raw as unknown as AppData;

  // References: every record must belong to a vehicle in the file.
  const vehicleIds = new Set(data.vehicles.map((v) => v.id));
  for (const key of ['maintenance', 'fuel', 'odometer', 'schedules'] as const) {
    (data[key] as { vehicleId: string }[]).forEach((r, i) => {
      if (!vehicleIds.has(r.vehicleId)) errors.push(`${key} #${i + 1}: vehicle "${r.vehicleId}" does not exist in the file.`);
    });
  }
  for (const [i, s] of data.schedules.entries()) {
    if (!s.intervalKm && !s.intervalMonths) errors.push(`schedules #${i + 1}: needs a km interval, a month interval or both.`);
  }

  // Odometer readings of each vehicle must not go backwards in time.
  for (const v of data.vehicles) {
    const readings = [
      ...data.fuel.filter((r) => r.vehicleId === v.id).map((r) => ({ d: r.date, m: r.mileage, what: 'fuel' })),
      ...data.maintenance.filter((r) => r.vehicleId === v.id).map((r) => ({ d: r.date, m: r.mileage, what: 'service' })),
      ...data.odometer.filter((r) => r.vehicleId === v.id).map((r) => ({ d: r.date, m: r.mileage, what: 'reading' })),
    ].sort((a, b) => a.d.localeCompare(b.d) || a.m - b.m);
    for (let i = 1; i < readings.length; i++) {
      if (readings[i].m < readings[i - 1].m) {
        errors.push(`${v.make} ${v.model}: odometer goes backwards on ${readings[i].d} (${readings[i].what}: ${readings[i].m} km after ${readings[i - 1].m} km).`);
      }
    }
  }

  if (!isObject(raw['settings'])) errors.push('"settings" is missing.');

  return errors.length ? fail() : { ok: true, errors: [], data, counts };
}

function checkField(value: unknown, rule: Rule): string | null {
  switch (rule) {
    case 'string':
      return typeof value === 'string' && value.trim() !== '' ? null : 'must be a non-empty text';
    case 'string?':
      return value === undefined || value === null || typeof value === 'string' ? null : 'must be text';
    case 'date':
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value))
        ? null
        : 'must be a date like 2026-03-14';
    case 'number':
      return typeof value === 'number' && isFinite(value) ? null : 'must be a number';
    case 'number>=0':
      return typeof value === 'number' && isFinite(value) && value >= 0 ? null : 'must be a number ≥ 0';
    case 'number?':
      return value === null || value === undefined || (typeof value === 'number' && value > 0) ? null : 'must be a positive number or empty';
    case 'boolean':
      return typeof value === 'boolean' ? null : 'must be true or false';
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
