import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DataService } from './data.service';
import { SCHEMA_VERSION } from './models';
import { passat, schedule } from './test-fixtures';

/** A small project data file: one car, one service interval, nothing else. */
function datasetFile(mileage: number) {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    vehicles: [{ ...passat, currentMileage: mileage }],
    maintenance: [],
    fuel: [],
    odometer: [],
    schedules: [{ ...schedule('Oil Change', 15000, 12), id: 'sch-oil' }],
    settings: { currency: 'MKD', dueSoonKm: 1000, dueSoonDays: 30, fuelPrice: 88 },
  });
}

describe('DataService', () => {
  let http: HttpTestingController;

  /** Starts the service the way the app does: it loads and the project file is answered. */
  async function start(fileMileage: number): Promise<DataService> {
    const service = TestBed.inject(DataService);
    http = TestBed.inject(HttpTestingController);
    http.expectOne('data/real-records.json').flush(datasetFile(fileMileage));
    await service.loaded;
    TestBed.tick(); // run the effect that saves to Local Storage
    return service;
  }

  /** A new visit: a fresh service that reads what the previous one saved. */
  function newVisit() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('loads the project data file on the first visit', async () => {
    const data = await start(280000);
    expect(data.vehicles().length).toBe(1);
    expect(data.vehicles()[0].currentMileage).toBe(280000);
    expect(data.loadError()).toBeNull();
  });

  it('picks up a newer project file when nothing was changed in the browser', async () => {
    await start(280000);
    newVisit();
    const data = await start(302628);
    expect(data.vehicles()[0].currentMileage).toBe(302628);
    expect(data.pendingDataset()).toBeNull();
  });

  it('keeps the user’s changes and asks before loading a newer project file', async () => {
    const first = await start(280000);
    first.addOdometerReading(passat.id, 281000, '2026-12-01');
    TestBed.tick();

    newVisit();
    const data = await start(302628);
    expect(data.vehicles()[0].currentMileage).toBe(281000); // the user's data is kept
    expect(data.pendingDataset()).not.toBeNull(); // the banner is shown

    data.acceptNewDataset();
    expect(data.vehicles()[0].currentMileage).toBe(302628);
    expect(data.pendingDataset()).toBeNull();
  });

  it('does not ask again after "Keep my data"', async () => {
    const first = await start(280000);
    first.addOdometerReading(passat.id, 281000, '2026-12-01');
    TestBed.tick();
    newVisit();
    (await start(302628)).keepSavedData();

    newVisit();
    const data = await start(302628);
    expect(data.pendingDataset()).toBeNull();
    expect(data.vehicles()[0].currentMileage).toBe(281000);
  });

  it('shows an error when the file cannot be loaded and nothing is saved', async () => {
    const data = TestBed.inject(DataService);
    http = TestBed.inject(HttpTestingController);
    http.expectOne('data/real-records.json').flush('', { status: 500, statusText: 'Server Error' });
    await data.loaded;
    expect(data.loadError()).not.toBeNull();
  });

  it('moves the odometer forward with a newer reading, never backwards', async () => {
    const data = await start(280000);
    data.addOdometerReading(passat.id, 281500, '2026-12-20');
    expect(data.vehicles()[0].currentMileage).toBe(281500);
    data.addOdometerReading(passat.id, 100, '2026-12-21');
    expect(data.vehicles()[0].currentMileage).toBe(281500);
  });

  it('deletes a vehicle together with all its records', async () => {
    const data = await start(280000);
    data.addOdometerReading(passat.id, 281000);
    data.deleteVehicle(passat.id);
    expect(data.vehicles()).toEqual([]);
    expect(data.odometer()).toEqual([]);
    expect(data.schedules()).toEqual([]);
  });
});
