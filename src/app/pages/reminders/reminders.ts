import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataService } from '../../core/data.service';
import { ServiceSchedule } from '../../core/models';
import { ForecastStatus, ServiceForecast } from '../../core/service-forecast';
import { Dialog } from '../../shared/dialog';
import { NotifyService } from '../../shared/notify.service';
import { statusLabel } from '../../shared/status-label';

@Component({
  selector: 'app-reminders',
  imports: [FormsModule, DatePipe, DecimalPipe, Dialog],
  templateUrl: './reminders.html',
})
export class Reminders {
  /** Edit a copy, so Cancel leaves the original untouched. */
  copy = <T extends object>(o: T): T => ({ ...o });

  data = inject(DataService);
  private router = inject(Router);
  private notify = inject(NotifyService);

  filter = signal<ForecastStatus | 'all'>('all');
  editing = signal<ServiceSchedule | null>(null);
  label = statusLabel;

  readonly tabs: { key: ForecastStatus | 'all'; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'due-soon', label: 'Due soon' },
    { key: 'ok', label: 'OK' },
  ];

  counts = computed(() => {
    const f = this.data.scopedForecasts();
    return { all: f.length, overdue: f.filter((x) => x.status === 'overdue').length, 'due-soon': f.filter((x) => x.status === 'due-soon').length, ok: f.filter((x) => x.status === 'ok').length };
  });

  list = computed(() => this.data.scopedForecasts().filter((f) => this.filter() === 'all' || f.status === this.filter()));

  driving = computed(() => {
    const v = this.data.selectedVehicle() ?? this.data.vehicles()[0];
    return v ? this.data.driving().get(v.id) ?? null : null;
  });

  markDone(f: ServiceForecast) {
    this.router.navigate(['/maintenance'], { queryParams: { add: 1, type: f.schedule.serviceType, vehicle: f.vehicle.id } });
  }

  openNew() {
    const v = this.data.selectedVehicle() ?? this.data.vehicles()[0];
    if (!v) return;
    this.editing.set({ id: '', vehicleId: v.id, serviceType: '', intervalKm: null, intervalMonths: 12, firstIntervalKm: null, firstIntervalMonths: null, notes: '' });
  }

  save(s: ServiceSchedule) {
    const num = (x: unknown) => (Number(x) > 0 ? Number(x) : null);
    const rec = { ...s, serviceType: s.serviceType.trim(), intervalKm: num(s.intervalKm), intervalMonths: num(s.intervalMonths), firstIntervalKm: num(s.firstIntervalKm), firstIntervalMonths: num(s.firstIntervalMonths) };
    if (!rec.intervalKm && !rec.intervalMonths) {
      this.notify.error('Set an interval in km, in months, or both.');
      return;
    }
    this.data.saveSchedule(rec);
    this.editing.set(null);
    this.notify.ok(`${rec.serviceType} interval saved.`);
  }

  remove(f: ServiceForecast) {
    if (confirm(`Remove the "${f.schedule.serviceType}" interval?`)) this.data.deleteSchedule(f.schedule.id);
  }
}
