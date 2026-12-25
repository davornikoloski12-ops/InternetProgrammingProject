import { estimateDriving, forecastService } from './service-forecast';
import { passat, schedule, service } from './test-fixtures';

describe('estimateDriving (algorithm B, part 1)', () => {
  it('calculates km per day from odometer readings', () => {
    const d = estimateDriving(
      [{ date: '2026-01-01', mileage: 100000 }, { date: '2026-04-01', mileage: 104500 }],
      '2026-04-11',
    );
    expect(d.kmPerDay).toBe(50);
    expect(d.estimatedMileage).toBe(105000); // 10 days after the last reading
  });

  it('needs at least two readings', () => {
    const d = estimateDriving([{ date: '2026-01-01', mileage: 100000 }], '2026-02-01');
    expect(d.kmPerDay).toBeNull();
    expect(d.basis).toBe('none');
  });

  it('prefers recent driving over the long-term average', () => {
    const d = estimateDriving(
      [
        { date: '2025-01-01', mileage: 80000 },
        { date: '2026-01-01', mileage: 98250 },
        { date: '2026-04-01', mileage: 105450 },
      ],
      '2026-04-01',
    );
    expect(d.basis).toBe('recent');
    expect(d.recentKmPerDay).toBe(80);
    expect(d.longTermKmPerDay!).toBeCloseTo(55.9, 1);
    expect(d.kmPerDay).toBe(80);
  });

  it('ignores a reading that goes backwards (typo)', () => {
    const d = estimateDriving(
      [{ date: '2026-01-01', mileage: 100000 }, { date: '2026-02-01', mileage: 10200 }, { date: '2026-04-01', mileage: 104500 }],
      '2026-04-01',
    );
    expect(d.kmPerDay).toBe(50);
  });
});

describe('forecastService (algorithm B, part 2)', () => {
  const today = '2026-04-01';
  const driving50 = estimateDriving([{ date: '2026-01-01', mileage: 100000 }, { date: '2026-04-01', mileage: 104500 }], today);
  const car = { ...passat, currentMileage: 104500 };

  it('turns the km limit into a date when km comes first', () => {
    const f = forecastService(schedule('Oil Change', 15000, 12), car, [service('Oil Change', '2026-01-01', 100000)], driving50, today);
    expect(f.remainingKm).toBe(10500);
    expect(f.kmDueDate).toBe('2026-10-28'); // 10,500 km / 50 km per day = 210 days
    expect(f.timeDueDate).toBe('2027-01-01');
    expect(f.dueDate).toBe('2026-10-28');
    expect(f.cause).toBe('km');
    expect(f.status).toBe('ok');
  });

  it('uses the time limit when the car is driven little', () => {
    const slow = estimateDriving([{ date: '2026-01-01', mileage: 100000 }, { date: '2026-04-01', mileage: 100450 }], today);
    const f = forecastService(schedule('Oil Change', 15000, 12), { ...car, currentMileage: 100450 }, [service('Oil Change', '2026-01-01', 100000)], slow, today);
    expect(f.cause).toBe('time');
    expect(f.dueDate).toBe('2027-01-01');
  });

  it('counts from the new car with the first interval when there is no record', () => {
    const brake = schedule('Brake Fluid', null, 24, { firstIntervalMonths: 36 });
    const f = forecastService(brake, car, [], driving50, today);
    expect(f.baseline.fromRecord).toBeFalse();
    expect(f.timeDueDate).toBe('2019-03-01'); // first registration 2016-03-01 + 36 months
    expect(f.status).toBe('overdue');
  });

  describe('car bought used (2020-06-01 at 176,000 km), no records', () => {
    const used = { ...car, currentMileage: 280000, purchaseDate: '2020-06-01', purchaseMileage: 176000 };

    it('assumes the last scheduled oil change before the purchase was done', () => {
      const f = forecastService(schedule('Oil Change', 15000, 12), used, [], driving50, today);
      expect(f.baseline).toEqual({ date: '2020-03-01', mileage: 165000, fromRecord: false, beforePurchase: true });
      expect(f.dueMileage).toBe(180000);
      expect(f.timeDueDate).toBe('2021-03-01');
    });

    it('keeps the timing belt due at 210,000 km – it fell due after the purchase', () => {
      const f = forecastService(schedule('Timing Belt', 210000, null), used, [], driving50, today);
      expect(f.baseline.beforePurchase).toBeFalse();
      expect(f.dueMileage).toBe(210000);
      expect(f.remainingKm).toBe(-70000);
      expect(f.status).toBe('overdue');
    });

    it('uses the normal interval once the first interval passed before the purchase', () => {
      const brake = schedule('Brake Fluid', null, 24, { firstIntervalMonths: 36 });
      const f = forecastService(brake, used, [], driving50, today);
      expect(f.baseline.date).toBe('2019-03-01'); // 2016-03-01 + 36 months
      expect(f.timeDueDate).toBe('2021-03-01'); // + 24 months
    });

    it('a real record still wins over the assumption', () => {
      const f = forecastService(schedule('Oil Change', 15000, 12), used, [service('Oil Change', '2025-11-22', 264600)], driving50, today);
      expect(f.baseline.fromRecord).toBeTrue();
      expect(f.dueMileage).toBe(279600);
    });
  });

  it('uses the normal interval after a record exists', () => {
    const brake = schedule('Brake Fluid', null, 24, { firstIntervalMonths: 36 });
    const f = forecastService(brake, car, [service('Brake Fluid', '2025-06-01', 95000)], driving50, today);
    expect(f.timeDueDate).toBe('2027-06-01');
    expect(f.status).toBe('ok');
  });

  it('reports a km overdue service', () => {
    const f = forecastService(schedule('Oil Change', 15000, 12), car, [service('Oil Change', '2025-06-01', 88000)], driving50, today);
    expect(f.remainingKm).toBe(-1500);
    expect(f.status).toBe('overdue');
    expect(f.message).toContain('Overdue by 1,500 km');
  });

  it('marks a service due soon', () => {
    const f = forecastService(schedule('Oil Change', 15000, 12), car, [service('Oil Change', '2025-04-20', 90000)], driving50, today);
    expect(f.status).toBe('due-soon'); // time limit 2026-04-20 is 19 days away
  });

  it('falls back to the time limit without driving data', () => {
    const none = estimateDriving([], today);
    const f = forecastService(schedule('Oil Change', 15000, 12), car, [service('Oil Change', '2026-01-01', 100000)], none, today);
    expect(f.kmDueDate).toBeNull();
    expect(f.dueDate).toBe('2027-01-01');
  });

  it('gives a date range when recent and long-term driving differ', () => {
    const d = estimateDriving(
      [{ date: '2025-01-01', mileage: 80000 }, { date: '2026-01-01', mileage: 98250 }, { date: '2026-04-01', mileage: 105450 }],
      today,
    );
    const f = forecastService(schedule('Oil Change', 15000, null), { ...car, currentMileage: 105450 }, [service('Oil Change', '2026-01-01', 98250)], d, today);
    expect(f.kmDueRange).not.toBeNull();
    expect(f.kmDueRange![0] < f.kmDueRange![1]).toBeTrue();
  });
});

describe('estimateDriving with a reading typed too high', () => {
  it('ignores only the typo and keeps the correct readings', () => {
    const d = estimateDriving(
      [
        { date: '2026-01-01', mileage: 100000 },
        { date: '2026-01-10', mileage: 1008000 }, // typo, should be 100,450
        { date: '2026-04-01', mileage: 104500 },
      ],
      '2026-04-01',
    );
    expect(d.kmPerDay).toBe(50); // 4,500 km in 90 days
  });
});
