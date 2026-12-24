import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataService } from '../core/data.service';
import { Vehicle } from '../core/models';
import { NotifyService } from './notify.service';

/** Adds a dated odometer reading. More readings = better service-date forecasts. */
@Component({
  selector: 'app-odometer-form',
  imports: [FormsModule],
  template: `
    <form class="inline-form" (ngSubmit)="save()">
      <label class="sr-only" [for]="id">New odometer reading in km</label>
      <input [id]="id" type="number" name="odo" placeholder="Odometer now (km)" min="0" inputmode="numeric"
             [ngModel]="value()" (ngModelChange)="value.set($event)" />
      <button class="btn small" type="submit" [disabled]="!value()">Save reading</button>
    </form>
  `,
})
export class OdometerForm {
  vehicle = input.required<Vehicle>();
  private data = inject(DataService);
  private notify = inject(NotifyService);
  value = signal<number | null>(null);
  id = `odo-${Math.random().toString(36).slice(2, 7)}`;

  save() {
    const km = Math.round(Number(this.value()));
    const v = this.vehicle();
    if (!km || km < 0) return;
    if (km < v.currentMileage && !confirm(`${km} km is lower than the current ${v.currentMileage} km. Save anyway?`)) return;
    this.data.addOdometerReading(v.id, km);
    this.value.set(null);
    this.notify.ok(`Odometer reading ${km.toLocaleString('en-GB')} km saved.`);
  }
}
