import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DataService } from '../../core/data.service';
import { Vehicle } from '../../core/models';
import { MoneyPipe } from '../../shared/money.pipe';
import { emptyVehicle, VehicleForm } from './vehicle-form';

@Component({
  selector: 'app-vehicles',
  imports: [DecimalPipe, MoneyPipe, RouterLink, VehicleForm],
  template: `
    <div class="page-header">
      <div>
        <h1>Vehicles</h1>
        <p class="muted">{{ data.vehicles().length }} car(s)</p>
      </div>
      <button class="btn primary" (click)="editing.set(new())">+ Add vehicle</button>
    </div>

    <div class="vehicle-grid">
      @for (c of cards(); track c.v.id) {
        <article class="card vehicle-card">
          <div class="vehicle-card-top">
            <div class="car-avatar" aria-hidden="true">{{ c.v.make.charAt(0) }}</div>
            <div class="grow">
              <h2><a [routerLink]="['/vehicles', c.v.id]">{{ c.v.make }} {{ c.v.model }}</a></h2>
              <span class="plate">{{ c.v.plate }}</span>
            </div>
            @if (c.alerts) { <span class="badge danger">{{ c.alerts }} need attention</span> }
          </div>
          <dl class="specs">
            <div><dt>Year</dt><dd>{{ c.v.year }}</dd></div>
            <div><dt>Engine</dt><dd>{{ c.v.engine || c.v.fuelType }}</dd></div>
            <div><dt>Odometer</dt><dd>{{ c.v.currentMileage | number }} km</dd></div>
            <div><dt>Consumption</dt><dd>{{ c.avg ? (c.avg | number: '1.1-1') + ' L/100km' : '—' }}</dd></div>
            <div><dt>Services logged</dt><dd>{{ c.services }}</dd></div>
            <div><dt>Total spent</dt><dd>{{ c.spent | money: 0 }}</dd></div>
          </dl>
          <div class="card-actions">
            <a class="btn small primary" [routerLink]="['/vehicles', c.v.id]">Open</a>
            <span class="grow"></span>
            <button class="btn small ghost" (click)="editing.set(copy(c.v))">Edit</button>
            <button class="btn small ghost danger-text" (click)="remove(c.v)">Delete</button>
          </div>
        </article>
      } @empty {
        <div class="card empty">
          <h2>No vehicles yet</h2>
          <p>Add your car to start tracking it.</p>
          <button class="btn primary" (click)="editing.set(new())">+ Add vehicle</button>
        </div>
      }
    </div>

    @if (editing(); as v) {
      <app-vehicle-form [vehicle]="v" (closed)="editing.set(null)" />
    }
  `,
})
export class Vehicles implements OnInit {
  /** Edit a copy, so Cancel leaves the original untouched. */
  copy = <T extends object>(o: T): T => ({ ...o });

  data = inject(DataService);
  private router = inject(Router);
  add = input<string>();
  editing = signal<Vehicle | null>(null);
  new = emptyVehicle;

  cards = computed(() =>
    this.data.vehicles().map((v) => ({
      v,
      services: this.data.maintenance().filter((m) => m.vehicleId === v.id).length,
      spent:
        this.data.maintenance().filter((m) => m.vehicleId === v.id).reduce((s, m) => s + m.cost, 0) +
        this.data.fuel().filter((f) => f.vehicleId === v.id).reduce((s, f) => s + f.totalCost, 0),
      alerts: this.data.forecasts().filter((f) => f.vehicle.id === v.id && f.status !== 'ok').length,
      avg: this.data.consumption().get(v.id)?.average ?? null,
    })),
  );

  ngOnInit() {
    if (this.add()) {
      this.editing.set(emptyVehicle());
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  remove(v: Vehicle) {
    if (confirm(`Delete ${v.make} ${v.model} and ALL its records? This cannot be undone.`)) this.data.deleteVehicle(v.id);
  }
}
