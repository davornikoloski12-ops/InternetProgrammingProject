import { FuelRecord, MaintenanceRecord, ServiceSchedule, Vehicle } from './models';

/**
 * Test fixtures.
 * NOTE: these are hand-made example logs, shaped like a 1.6 TDI Passat (≈ 5 L/100km, 66 L tank).
 * Replace / extend them with excerpts of the real fuel receipts and service book once they are
 * transcribed (see DEVLOG.md), and update the expected values by hand.
 */

let n = 0;
export function fill(date: string, mileage: number, liters: number, fullTank = true, price = 1.5): FuelRecord {
  return {
    id: `f${++n}`,
    vehicleId: 'passat',
    date,
    mileage,
    liters,
    pricePerLiter: price,
    totalCost: Math.round(liters * price * 100) / 100,
    fullTank,
  };
}

export const passat: Vehicle = {
  id: 'passat',
  make: 'Volkswagen',
  model: 'Passat B8 1.6 TDI',
  year: 2016,
  plate: 'TEST',
  fuelType: 'Diesel',
  currentMileage: 150000,
  firstRegistration: '2016-03-01',
  tankLiters: 66,
};

export function service(type: string, date: string, mileage: number): MaintenanceRecord {
  return { id: `m${++n}`, vehicleId: 'passat', type, date, mileage, cost: 0 };
}

export function schedule(type: string, km: number | null, months: number | null, extra: Partial<ServiceSchedule> = {}): ServiceSchedule {
  return { id: `s${++n}`, vehicleId: 'passat', serviceType: type, intervalKm: km, intervalMonths: months, ...extra };
}
