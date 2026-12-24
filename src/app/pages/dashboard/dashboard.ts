import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/data.service';
import { addMonths, monthKey, monthLabel } from '../../core/date-utils';
import { BarChart, ChartBar } from '../../shared/bar-chart';
import { ForecastList } from '../../shared/forecast-list';
import { MoneyPipe } from '../../shared/money.pipe';
import { OdometerForm } from '../../shared/odometer-form';

interface Activity {
  kind: 'fuel' | 'maintenance';
  date: string;
  title: string;
  mileage: number;
  cost: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, DecimalPipe, MoneyPipe, BarChart, ForecastList, OdometerForm],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  data = inject(DataService);

  /** The dashboard is about one car: the selected one, or the first. */
  vehicle = computed(() => this.data.selectedVehicle() ?? this.data.vehicles()[0] ?? null);

  consumption = computed(() => (this.vehicle() ? this.data.consumption().get(this.vehicle()!.id) ?? null : null));
  driving = computed(() => (this.vehicle() ? this.data.driving().get(this.vehicle()!.id) ?? null : null));
  anomalies = computed(() => (this.vehicle() ? (this.data.anomalies().get(this.vehicle()!.id) ?? []).slice(-3).reverse() : []));
  forecasts = computed(() => this.data.forecasts().filter((f) => f.vehicle.id === this.vehicle()?.id));
  alerts = computed(() => this.forecasts().filter((f) => f.status !== 'ok'));

  /** First-run checklist: shown until the basics are in. */
  setup = computed(() => {
    const v = this.vehicle();
    if (!v) return null;
    const steps = [
      { done: v.currentMileage > 0, text: 'Enter the current odometer reading' },
      { done: this.data.maintenance().some((m) => m.vehicleId === v.id), text: 'Add the services from the service book', link: '/maintenance' },
      { done: this.data.fuel().filter((f) => f.vehicleId === v.id).length >= 2, text: 'Add fuel receipts (at least two full tanks)', link: '/fuel' },
    ];
    return steps.every((s) => s.done) ? null : steps;
  });

  thisMonth = computed(() => {
    const key = monthKey(this.data.today());
    return this.data.monthlyExpenses().find((m) => m.key === key) ?? { fuel: 0, maintenance: 0, total: 0 };
  });

  last12 = computed(() => {
    const from = monthKey(addMonths(this.data.today(), -11));
    return this.data.monthlyExpenses().filter((m) => m.key >= from).reduce((s, m) => s + m.total, 0);
  });

  recent = computed<Activity[]>(() => {
    const id = this.vehicle()?.id;
    return [
      ...this.data.fuel().filter((f) => f.vehicleId === id).map<Activity>((f) => ({
        kind: 'fuel', date: f.date, title: `${f.liters.toFixed(1)} L${f.fullTank ? '' : ' (partial)'}${f.station ? ' · ' + f.station : ''}`, mileage: f.mileage, cost: f.totalCost,
      })),
      ...this.data.maintenance().filter((m) => m.vehicleId === id).map<Activity>((m) => ({
        kind: 'maintenance', date: m.date, title: m.type, mileage: m.mileage, cost: m.cost,
      })),
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  });

  chart = computed<ChartBar[]>(() => {
    const byKey = new Map(this.data.monthlyExpenses().map((m) => [m.key, m]));
    return [5, 4, 3, 2, 1, 0].map((i) => {
      const k = monthKey(addMonths(this.data.today(), -i));
      return {
        label: monthLabel(k).split(' ')[0],
        segments: [
          { name: 'Fuel', value: byKey.get(k)?.fuel ?? 0, color: 'var(--c-fuel)' },
          { name: 'Service', value: byKey.get(k)?.maintenance ?? 0, color: 'var(--c-maint)' },
        ],
      };
    });
  });
}
