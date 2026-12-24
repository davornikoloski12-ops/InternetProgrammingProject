import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/data.service';
import { Vehicle } from '../../core/models';
import { ForecastList } from '../../shared/forecast-list';
import { MoneyPipe } from '../../shared/money.pipe';
import { OdometerForm } from '../../shared/odometer-form';
import { SegmentsTable } from '../../shared/segments-table';
import { VehicleForm } from '../vehicles/vehicle-form';

/** /vehicles/:id – everything about one car. The :id comes in through component input binding. */
@Component({
  selector: 'app-vehicle-detail',
  imports: [RouterLink, DatePipe, DecimalPipe, MoneyPipe, ForecastList, OdometerForm, SegmentsTable, VehicleForm],
  templateUrl: './vehicle-detail.html',
})
export class VehicleDetail {
  /** Edit a copy, so Cancel leaves the original untouched. */
  copy = <T extends object>(o: T): T => ({ ...o });

  data = inject(DataService);

  id = input.required<string>();
  editing = signal<Vehicle | null>(null);

  vehicle = computed(() => this.data.vehicleById(this.id()) ?? null);
  driving = computed(() => this.data.driving().get(this.id()) ?? null);
  consumption = computed(() => this.data.consumption().get(this.id()) ?? null);
  anomalies = computed(() => this.data.anomalies().get(this.id()) ?? []);
  forecasts = computed(() => this.data.forecasts().filter((f) => f.vehicle.id === this.id()));

  services = computed(() =>
    this.data.maintenance().filter((m) => m.vehicleId === this.id()).sort((a, b) => b.date.localeCompare(a.date)),
  );

  readings = computed(() =>
    this.data.odometer().filter((r) => r.vehicleId === this.id()).sort((a, b) => b.date.localeCompare(a.date)),
  );

  totals = computed(() => {
    const fuel = this.data.fuel().filter((f) => f.vehicleId === this.id()).reduce((s, f) => s + f.totalCost, 0);
    const service = this.services().reduce((s, m) => s + m.cost, 0);
    return { fuel, service, total: fuel + service };
  });

  removeReading(id: string) {
    if (confirm('Delete this odometer reading?')) this.data.deleteOdometerReading(id);
  }
}
