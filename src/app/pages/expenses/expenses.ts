import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataService, MonthlyExpense } from '../../core/data.service';
import { monthLabel } from '../../core/date-utils';
import { BarChart, ChartBar } from '../../shared/bar-chart';
import { MoneyPipe } from '../../shared/money.pipe';

@Component({
  selector: 'app-expenses',
  imports: [FormsModule, DecimalPipe, MoneyPipe, BarChart],
  templateUrl: './expenses.html',
})
export class Expenses {
  data = inject(DataService);

  years = computed(() => {
    const ys = new Set(this.data.monthlyExpenses().map((m) => m.key.slice(0, 4)));
    ys.add(this.data.today().slice(0, 4));
    return [...ys].sort().reverse();
  });
  year = signal(new Date().getFullYear().toString());

  months = computed<MonthlyExpense[]>(() => {
    const byKey = new Map(this.data.monthlyExpenses().map((m) => [m.key, m]));
    return Array.from({ length: 12 }, (_, i) => {
      const key = `${this.year()}-${String(i + 1).padStart(2, '0')}`;
      return byKey.get(key) ?? { key, fuel: 0, maintenance: 0, total: 0 };
    });
  });

  chart = computed<ChartBar[]>(() =>
    this.months().map((m) => ({
      label: monthLabel(m.key).split(' ')[0],
      segments: [
        { name: 'Fuel', value: m.fuel, color: 'var(--c-fuel)' },
        { name: 'Service', value: m.maintenance, color: 'var(--c-maint)' },
      ],
    })),
  );

  totals = computed(() => {
    const fuel = this.months().reduce((s, x) => s + x.fuel, 0);
    const maintenance = this.months().reduce((s, x) => s + x.maintenance, 0);
    const active = this.months().filter((x) => x.total > 0).length;
    return { fuel, maintenance, total: fuel + maintenance, average: active ? (fuel + maintenance) / active : 0 };
  });

  /** Cost per km for the year: all costs / km driven in that year (from odometer readings). */
  costPerKm = computed(() => {
    const v = this.data.selectedVehicle() ?? this.data.vehicles()[0];
    if (!v) return null;
    const r = this.data.readingsOf(v.id).filter((x) => x.date.startsWith(this.year())).map((x) => x.mileage);
    const km = r.length > 1 ? Math.max(...r) - Math.min(...r) : 0;
    return km > 0 ? { km, perKm: this.totals().total / km } : null;
  });

  categories = computed(() => {
    const map = new Map<string, number>();
    for (const r of this.data.scopedMaintenance()) {
      if (r.date.startsWith(this.year())) map.set(r.type, (map.get(r.type) ?? 0) + r.cost);
    }
    if (this.totals().fuel) map.set('Fuel', this.totals().fuel);
    const list = [...map].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const max = Math.max(1, ...list.map((l) => l.value));
    return list.map((l) => ({ ...l, pct: (l.value / max) * 100 }));
  });

  label = (key: string) => monthLabel(key, 'long');
}
