import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DataService } from '../../core/data.service';
import { todayIso } from '../../core/date-utils';
import { FuelRecord } from '../../core/models';
import { Dialog } from '../../shared/dialog';
import { MoneyPipe } from '../../shared/money.pipe';
import { NotifyService } from '../../shared/notify.service';
import { SegmentsTable } from '../../shared/segments-table';

@Component({
  selector: 'app-fuel',
  imports: [FormsModule, DatePipe, DecimalPipe, MoneyPipe, RouterLink, Dialog, SegmentsTable],
  templateUrl: './fuel.html',
})
export class Fuel implements OnInit {
  data = inject(DataService);
  private router = inject(Router);
  private notify = inject(NotifyService);

  add = input<string>();
  editing = signal<FuelRecord | null>(null);

  vehicle = computed(() => this.data.selectedVehicle() ?? this.data.vehicles()[0] ?? null);
  result = computed(() => (this.vehicle() ? this.data.consumption().get(this.vehicle()!.id) ?? null : null));

  /** Fill-ups, newest first, with any problem the algorithm found. */
  rows = computed(() => {
    const v = this.vehicle();
    if (!v) return [];
    const issues = new Map(this.result()?.issues.map((i) => [i.recordId, i.message]) ?? []);
    return this.data
      .fuel()
      .filter((f) => f.vehicleId === v.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.mileage - a.mileage)
      .map((r) => ({ r, issue: issues.get(r.id) ?? null }));
  });

  totals = computed(() => {
    const list = this.rows().map((x) => x.r);
    const liters = list.reduce((s, r) => s + r.liters, 0);
    const cost = list.reduce((s, r) => s + r.totalCost, 0);
    return { liters, cost, price: liters ? cost / liters : null };
  });

  ngOnInit() {
    if (this.add()) {
      this.openNew();
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  openNew() {
    const v = this.vehicle();
    if (!v) return;
    const last = this.rows()[0]?.r;
    this.editing.set({
      id: '', vehicleId: v.id, date: todayIso(), mileage: v.currentMileage, liters: 0,
      pricePerLiter: this.data.settings().fuelPrice || last?.pricePerLiter || 0, totalCost: 0, fullTank: true, station: last?.station ?? '',
    });
  }

  edit(r: FuelRecord) {
    this.editing.set({ ...r });
  }

  /** Keep litres × price = total in sync, whichever the user types. */
  recalc(r: FuelRecord, changed: 'liters' | 'price' | 'total') {
    const l = Number(r.liters) || 0;
    const p = Number(r.pricePerLiter) || 0;
    const t = Number(r.totalCost) || 0;
    if (changed === 'total') {
      if (l > 0) r.pricePerLiter = Math.round((t / l) * 1000) / 1000;
    } else {
      r.totalCost = Math.round(l * p * 100) / 100;
    }
  }

  save(r: FuelRecord) {
    this.data.saveFuel({ ...r, liters: Number(r.liters), pricePerLiter: Number(r.pricePerLiter), totalCost: Number(r.totalCost), mileage: Number(r.mileage) });
    this.editing.set(null);
    this.notify.ok('Fill-up saved.');
  }

  remove(r: FuelRecord) {
    if (confirm(`Delete the fill-up from ${r.date}?`)) {
      this.data.deleteFuel(r.id);
      this.notify.ok('Fill-up deleted.');
    }
  }
}
