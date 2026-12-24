export type FuelType = 'Petrol' | 'Diesel' | 'Hybrid' | 'Electric' | 'LPG';

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  plate: string;
  fuelType: FuelType;
  /** Odometer (km) as last known. Updated automatically from newer records. */
  currentMileage: number;
  /** First registration date (ISO). Services with no record are counted from here, from 0 km. */
  firstRegistration: string;
  /** When we bought the car (ISO) and its odometer then – set for a car bought used. Services with no record
   *  are then assumed done on schedule up to the purchase, and counted from there. */
  purchaseDate?: string;
  purchaseMileage?: number;
  /** Fuel tank capacity in litres, used to detect impossible fill-ups. */
  tankLiters: number;
  engine?: string;
  engineCode?: string;
  color?: string;
  vin?: string;
  notes?: string;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  type: string; // e.g. "Oil Change", "Repair"
  date: string; // ISO yyyy-mm-dd
  mileage: number;
  cost: number;
  garage?: string;
  description?: string;
}

export interface FuelRecord {
  id: string;
  vehicleId: string;
  date: string;
  mileage: number; // odometer at fill-up
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  fullTank: boolean;
  station?: string;
}

/** A plain odometer reading (e.g. typed in on the dashboard). */
export interface OdometerReading {
  id: string;
  vehicleId: string;
  date: string;
  mileage: number;
}

/** How often a service must be done, from the manufacturer's schedule. */
export interface ServiceSchedule {
  id: string;
  vehicleId: string;
  serviceType: string;
  intervalKm: number | null;
  intervalMonths: number | null;
  /** Some services have a different first interval (e.g. brake fluid: first after 36 months, then every 24). */
  firstIntervalKm?: number | null;
  firstIntervalMonths?: number | null;
  notes?: string;
}

export interface AppSettings {
  currency: string; // ISO code, e.g. EUR, MKD
  dueSoonKm: number;
  dueSoonDays: number;
  /** Current pump price per litre, pre-filled on a new fill-up. Maximum retail price set by RKE (Macedonian energy regulator). */
  fuelPrice: number;
}

export const SCHEMA_VERSION = 2;

export interface AppData {
  schemaVersion: number;
  vehicles: Vehicle[];
  maintenance: MaintenanceRecord[];
  fuel: FuelRecord[];
  odometer: OdometerReading[];
  schedules: ServiceSchedule[];
  settings: AppSettings;
}

export const SERVICE_TYPES = [
  'Oil Change',
  'Air Filter',
  'Cabin Filter',
  'Fuel Filter',
  'Brake Fluid',
  'Brake Pads',
  'Brake Discs',
  'Timing Belt',
  'DSG Oil',
  'Tyres',
  'Tyre Change (seasonal)',
  'Battery',
  'Technical Inspection',
  'Registration',
  'Insurance',
  'Repair',
  'Other',
];

export const FUEL_TYPES: FuelType[] = ['Diesel', 'Petrol', 'Hybrid', 'Electric', 'LPG'];
