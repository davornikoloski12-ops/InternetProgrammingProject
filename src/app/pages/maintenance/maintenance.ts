import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataService } from '../../core/data.service';
import { todayIso } from '../../core/date-utils';
import { MaintenanceRecord } from '../../core/models';
import { Dialog } from '../../shared/dialog';
import { MoneyPipe } from '../../shared/money.pipe';
import { NotifyService } from '../../shared/notify.service';

type SortKey = 'date-desc' | 'date-asc' | 'cost-desc' | 'mileage-desc';

@Component({
  selector: 'app-maintenance',
  imports: [FormsModule, DatePipe, DecimalPipe, MoneyPipe, Dialog],
  templateUrl: './maintenance.html',
})
export class Maintenance implements OnInit {
  /** Edit a copy, so Cancel leaves the original untouched. */
  copy = <T extends object>(o: T): T => ({ ...o });

  data = inject(DataService);
  private router = inject(Router);
  private notify = inject(NotifyService);

  // ?add=1&type=Oil%20Change&vehicle=passat-b8
  add = input<string>();
  type = input<string>();
  vehicle = input<string>();

  search = signal('');
  typeFilter = signal('');
  from = signal('');
  to = signal('');
  sort = signal<SortKey>('date-desc');
  editing = signal<MaintenanceRecord | null>(null);

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = this.data.scopedMaintenance().filter((r) => {
      if (this.typeFilter() && r.type !== this.typeFilter()) return false;
      if (this.from() && r.date < this.from()) return false;
      if (this.to() && r.date > this.to()) return false;
      return !q || `${r.type} ${r.garage ?? ''} ${r.description ?? ''}`.toLowerCase().includes(q);
    });
    const s = this.sort();
    return list.sort((a, b) =>
      s === 'date-asc' ? a.date.localeCompare(b.date)
      : s === 'cost-desc' ? b.cost - a.cost
      : s === 'mileage-desc' ? b.mileage - a.mileage
      : b.date.localeCompare(a.date) || b.mileage - a.mileage,
    );
  });

  total = computed(() => this.filtered().reduce((s, r) => s + r.cost, 0));
  usedTypes = computed(() => [...new Set(this.data.scopedMaintenance().map((r) => r.type))].sort());
  hasFilters = computed(() => !!(this.search() || this.typeFilter() || this.from() || this.to()));

  ngOnInit() {
    if (this.add()) {
      this.openNew(this.type(), this.vehicle());
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  clearFilters() {
    this.search.set('');
    this.typeFilter.set('');
    this.from.set('');
    this.to.set('');
  }

  openNew(type = '', vehicleId?: string) {
    const vid = vehicleId || this.data.selectedVehicle()?.id || this.data.vehicles()[0]?.id;
    if (!vid) return;
    this.editing.set({
      id: '', vehicleId: vid, type: type || 'Oil Change', date: todayIso(),
      mileage: this.data.vehicleById(vid)?.currentMileage ?? 0, cost: 0, garage: '', description: '',
    });
  }

  save(r: MaintenanceRecord) {
    this.data.saveMaintenance({ ...r, type: r.type.trim(), cost: Number(r.cost) || 0, mileage: Number(r.mileage) || 0 });
    this.editing.set(null);
    this.notify.ok(`${r.type} saved – the service forecast has been updated.`);
  }

  remove(r: MaintenanceRecord) {
    if (confirm(`Delete "${r.type}" from ${r.date}?`)) {
      this.data.deleteMaintenance(r.id);
      this.notify.ok('Record deleted.');
    }
  }
}
