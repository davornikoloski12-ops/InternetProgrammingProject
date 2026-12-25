import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { detectAnomalies, Anomaly } from './anomalies';
import { monthKey, newId, todayIso } from './date-utils';
import { DatasetMeta, decideDataset, hashText, parseMeta } from './dataset-sync';
import { analyzeConsumption, ConsumptionResult } from './fuel-consumption';
import {
  AppData,
  AppSettings,
  FuelRecord,
  MaintenanceRecord,
  OdometerReading,
  SCHEMA_VERSION,
  ServiceSchedule,
  SERVICE_TYPES,
  Vehicle,
} from './models';
import { DrivingEstimate, estimateDriving, forecastService, Reading, ServiceForecast } from './service-forecast';

const STORAGE_KEY = 'autocare-data-v2';
const SELECTED_KEY = 'autocare-selected-vehicle';
const META_KEY = 'autocare-dataset-meta';
const DATA_URL = 'data/real-records.json';

// fuelPrice: Eurodiesel BS maximum retail price set by RKE from 2026-12-08 (88.00 MKD/L); Makpetrol sells at this price.
const DEFAULT_SETTINGS: AppSettings = { currency: 'MKD', dueSoonKm: 1000, dueSoonDays: 30, fuelPrice: 88 };

export interface MonthlyExpense {
  key: string; // yyyy-mm
  fuel: number;
  maintenance: number;
  total: number;
}

/**
 * State management: one service, Angular signals.
 *  - writable signals hold the data (vehicles, fuel, maintenance, odometer, schedules, settings)
 *  - computed signals call the pure algorithms (consumption, driving, forecasts, anomalies)
 *    and update automatically whenever the data changes
 *  - one effect saves everything to Local Storage
 * Components only read signals and call the methods below.
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  private http = inject(HttpClient);

  readonly loading = signal(true);
  /** A newer project data file that wasn't loaded because the user changed their data (shows a banner). */
  readonly pendingDataset = signal<string | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly storageAvailable = signal(storageWorks());

  readonly vehicles = signal<Vehicle[]>([]);
  readonly maintenance = signal<MaintenanceRecord[]>([]);
  readonly fuel = signal<FuelRecord[]>([]);
  readonly odometer = signal<OdometerReading[]>([]);
  readonly schedules = signal<ServiceSchedule[]>([]);
  readonly settings = signal<AppSettings>(DEFAULT_SETTINGS);

  /** 'all' or a vehicle id – chosen in the sidebar. */
  readonly selectedVehicleId = signal<string>(readStorage(SELECTED_KEY) ?? 'all');
  readonly selectedVehicle = computed(() => this.vehicles().find((v) => v.id === this.selectedVehicleId()) ?? null);

  readonly today = signal(todayIso());

  // ---------- derived state (algorithms) ----------

  /** Algorithm A per vehicle. */
  readonly consumption = computed(() => {
    const map = new Map<string, ConsumptionResult>();
    for (const v of this.vehicles()) {
      map.set(v.id, analyzeConsumption(this.fuel().filter((f) => f.vehicleId === v.id), { tankLiters: v.tankLiters || 66 }));
    }
    return map;
  });

  /** Algorithm B, part 1: how much each car is driven. */
  readonly driving = computed(() => {
    const map = new Map<string, DrivingEstimate>();
    for (const v of this.vehicles()) map.set(v.id, estimateDriving(this.readingsOf(v.id), this.today()));
    return map;
  });

  /** Algorithm B, part 2: next service of every schedule, most urgent first. */
  readonly forecasts = computed<ServiceForecast[]>(() => {
    const byId = new Map(this.vehicles().map((v) => [v.id, v]));
    const s = this.settings();
    const order = { overdue: 0, 'due-soon': 1, ok: 2 } as const;
    return this.schedules()
      .filter((sch) => byId.has(sch.vehicleId))
      .map((sch) =>
        forecastService(sch, byId.get(sch.vehicleId)!, this.maintenance(), this.driving().get(sch.vehicleId)!, this.today(), {
          km: s.dueSoonKm,
          days: s.dueSoonDays,
        }),
      )
      .sort((a, b) => order[a.status] - order[b.status] || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  });

  /** Algorithm C per vehicle. */
  readonly anomalies = computed(() => {
    const map = new Map<string, Anomaly[]>();
    for (const [id, c] of this.consumption()) map.set(id, detectAnomalies(c.segments));
    return map;
  });

  readonly scopedMaintenance = computed(() => this.scope(this.maintenance()));
  readonly scopedFuel = computed(() => this.scope(this.fuel()));
  readonly scopedForecasts = computed(() => {
    const id = this.selectedVehicleId();
    return id === 'all' ? this.forecasts() : this.forecasts().filter((f) => f.vehicle.id === id);
  });
  readonly alertCount = computed(() => this.forecasts().filter((f) => f.status !== 'ok').length);

  readonly monthlyExpenses = computed<MonthlyExpense[]>(() => {
    const map = new Map<string, MonthlyExpense>();
    const get = (key: string) => {
      if (!map.has(key)) map.set(key, { key, fuel: 0, maintenance: 0, total: 0 });
      return map.get(key)!;
    };
    for (const f of this.scopedFuel()) get(monthKey(f.date)).fuel += f.totalCost;
    for (const m of this.scopedMaintenance()) get(monthKey(m.date)).maintenance += m.cost;
    return [...map.values()].map((e) => ({ ...e, total: e.fuel + e.maintenance })).sort((a, b) => a.key.localeCompare(b.key));
  });

  readonly serviceTypes = computed(() => {
    const names = new Set(SERVICE_TYPES);
    this.maintenance().forEach((m) => names.add(m.type));
    this.schedules().forEach((s) => names.add(s.serviceType));
    return [...names];
  });

  private ready = false;
  /** Resolves when the first load has finished (used by the tests). */
  readonly loaded: Promise<void>;

  constructor() {
    this.loaded = this.load();
    effect(() => {
      const json = JSON.stringify(this.snapshot());
      if (this.ready) writeStorage(STORAGE_KEY, json);
    });
    effect(() => writeStorage(SELECTED_KEY, this.selectedVehicleId()));
  }

  // ---------- loading ----------

  /** Loads saved data, or the real dataset on first start. Public so the error screen can retry. */
  async load() {
    this.loading.set(true);
    this.loadError.set(null);
    this.pendingDataset.set(null);
    try {
      const saved = readStorage(STORAGE_KEY);
      // Always look at the project file, so a newer version of it is noticed (see dataset-sync.ts).
      let datasetText: string | null = null;
      try {
        datasetText = await firstValueFrom(this.http.get(DATA_URL, { responseType: 'text' }));
      } catch (e) {
        if (!saved) throw e; // offline and nothing saved: nothing to show
      }

      const decision = datasetText === null ? 'use-saved' : decideDataset(saved, parseMeta(readStorage(META_KEY)), datasetText);
      if (decision === 'use-dataset') {
        this.useDataset(datasetText!);
      } else {
        this.apply(JSON.parse(saved!) as AppData);
        if (decision === 'ask') this.pendingDataset.set(datasetText);
      }
      this.ready = true;
    } catch (e) {
      console.error(e);
      this.loadError.set('The car data could not be loaded. Check your connection and try again.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Loads the project data file and remembers its fingerprints. */
  private useDataset(datasetText: string) {
    this.apply(JSON.parse(datasetText) as AppData);
    const saved = JSON.stringify(this.snapshot());
    writeStorage(STORAGE_KEY, saved);
    const meta: DatasetMeta = { datasetHash: hashText(datasetText), pristineHash: hashText(saved) };
    writeStorage(META_KEY, JSON.stringify(meta));
  }

  /** Banner: replace my data with the newer project file. */
  acceptNewDataset() {
    const text = this.pendingDataset();
    if (!text) return;
    this.useDataset(text);
    this.pendingDataset.set(null);
  }

  /** Banner: keep my data, and don't ask again for this version of the file. */
  keepSavedData() {
    const text = this.pendingDataset();
    if (!text) return;
    const old = parseMeta(readStorage(META_KEY));
    writeStorage(META_KEY, JSON.stringify({ datasetHash: hashText(text), pristineHash: old?.pristineHash ?? '' }));
    this.pendingDataset.set(null);
  }


  async resetToDataset() {
    this.ready = false;
    removeStorage(STORAGE_KEY);
    this.selectedVehicleId.set('all');
    await this.load();
  }

  snapshot(): AppData {
    return {
      schemaVersion: SCHEMA_VERSION,
      vehicles: this.vehicles(),
      maintenance: this.maintenance(),
      fuel: this.fuel(),
      odometer: this.odometer(),
      schedules: this.schedules(),
      settings: this.settings(),
    };
  }

  /** Replaces everything (used by import, after validation). */
  apply(data: Partial<AppData>) {
    this.vehicles.set(data.vehicles ?? []);
    this.maintenance.set(data.maintenance ?? []);
    this.fuel.set(data.fuel ?? []);
    this.odometer.set(data.odometer ?? []);
    this.schedules.set(data.schedules ?? []);
    this.settings.set({ ...DEFAULT_SETTINGS, ...(data.settings ?? {}) });
    const sel = this.selectedVehicleId();
    if (sel !== 'all' && !this.vehicles().some((v) => v.id === sel)) this.selectedVehicleId.set('all');
    if (this.vehicles().length === 1) this.selectedVehicleId.set(this.vehicles()[0].id);
  }

  updateSettings(patch: Partial<AppSettings>) {
    this.settings.update((s) => ({ ...s, ...patch }));
  }

  // ---------- vehicles ----------

  vehicleById(id: string) {
    return this.vehicles().find((v) => v.id === id);
  }

  vehicleName(id: string) {
    const v = this.vehicleById(id);
    return v ? `${v.make} ${v.model}` : 'Unknown vehicle';
  }

  saveVehicle(v: Vehicle): Vehicle {
    const vehicle = { ...v, id: v.id || newId('veh') };
    this.vehicles.update((list) => (v.id ? list.map((x) => (x.id === v.id ? vehicle : x)) : [...list, vehicle]));
    return vehicle;
  }

  deleteVehicle(id: string) {
    this.vehicles.update((l) => l.filter((v) => v.id !== id));
    this.maintenance.update((l) => l.filter((r) => r.vehicleId !== id));
    this.fuel.update((l) => l.filter((r) => r.vehicleId !== id));
    this.odometer.update((l) => l.filter((r) => r.vehicleId !== id));
    this.schedules.update((l) => l.filter((r) => r.vehicleId !== id));
    if (this.selectedVehicleId() === id) this.selectedVehicleId.set('all');
  }

  /** All dated odometer readings of a vehicle: the purchase, fill-ups, services and manual readings. */
  readingsOf(vehicleId: string): Reading[] {
    const v = this.vehicleById(vehicleId);
    const bought = v?.purchaseDate && v.purchaseMileage != null ? [{ date: v.purchaseDate, mileage: v.purchaseMileage }] : [];
    return [
      ...bought,
      ...this.fuel().filter((r) => r.vehicleId === vehicleId),
      ...this.maintenance().filter((r) => r.vehicleId === vehicleId),
      ...this.odometer().filter((r) => r.vehicleId === vehicleId),
    ].map((r) => ({ date: r.date, mileage: r.mileage }));
  }

  addOdometerReading(vehicleId: string, mileage: number, date = todayIso()) {
    this.odometer.update((l) => [...l, { id: newId('odo'), vehicleId, date, mileage }]);
    this.bumpMileage(vehicleId, mileage);
  }

  deleteOdometerReading(id: string) {
    this.odometer.update((l) => l.filter((r) => r.id !== id));
  }

  private bumpMileage(vehicleId: string, mileage: number) {
    this.vehicles.update((list) =>
      list.map((v) => (v.id === vehicleId && mileage > v.currentMileage ? { ...v, currentMileage: mileage } : v)),
    );
  }

  // ---------- maintenance ----------

  saveMaintenance(r: MaintenanceRecord) {
    const rec = { ...r, id: r.id || newId('mnt') };
    this.maintenance.update((list) => (r.id ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec]));
    this.bumpMileage(rec.vehicleId, rec.mileage);
  }

  deleteMaintenance(id: string) {
    this.maintenance.update((l) => l.filter((r) => r.id !== id));
  }

  // ---------- fuel ----------

  saveFuel(r: FuelRecord) {
    const rec = { ...r, id: r.id || newId('fuel') };
    this.fuel.update((list) => (r.id ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec]));
    this.bumpMileage(rec.vehicleId, rec.mileage);
  }

  deleteFuel(id: string) {
    this.fuel.update((l) => l.filter((r) => r.id !== id));
  }

  // ---------- schedules ----------

  saveSchedule(s: ServiceSchedule) {
    const rec = { ...s, id: s.id || newId('sch') };
    this.schedules.update((list) => (s.id ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec]));
  }

  deleteSchedule(id: string) {
    this.schedules.update((l) => l.filter((s) => s.id !== id));
  }

  private scope<T extends { vehicleId: string }>(items: T[]): T[] {
    const id = this.selectedVehicleId();
    return id === 'all' ? items : items.filter((i) => i.vehicleId === id);
  }
}

function storageWorks(): boolean {
  try {
    localStorage.setItem('__autocare_test', '1');
    localStorage.removeItem('__autocare_test');
    return true;
  } catch {
    return false;
  }
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage full or disabled – the banner in the layout tells the user */
  }
}

function removeStorage(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
