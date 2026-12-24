import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../core/data.service';
import { FUEL_TYPES, Vehicle } from '../../core/models';
import { Dialog } from '../../shared/dialog';
import { NotifyService } from '../../shared/notify.service';

export const emptyVehicle = (): Vehicle => ({
  id: '', make: '', model: '', year: new Date().getFullYear(), plate: '', fuelType: 'Diesel',
  currentMileage: 0, firstRegistration: '', tankLiters: 60, engine: '', engineCode: '', color: '', vin: '', notes: '',
});

/** Add / edit vehicle dialog, shared by the list and the detail page. */
@Component({
  selector: 'app-vehicle-form',
  imports: [FormsModule, Dialog],
  template: `
    <app-dialog [heading]="vehicle().id ? 'Edit vehicle' : 'Add vehicle'" (closed)="closed.emit()">
      @let v = vehicle();
      <form #f="ngForm" (ngSubmit)="f.valid && save(v)" class="form-grid" novalidate>
        <label>Make *<input name="make" [(ngModel)]="v.make" required /></label>
        <label>Model *<input name="model" [(ngModel)]="v.model" required /></label>
        <label>Year *<input type="number" name="year" [(ngModel)]="v.year" required min="1950" [max]="maxYear" /></label>
        <label>Licence plate *<input name="plate" [(ngModel)]="v.plate" required /></label>
        <label>Engine<input name="engine" [(ngModel)]="v.engine" placeholder="1.6 TDI, 88 kW" /></label>
        <label>Engine code<input name="engineCode" [(ngModel)]="v.engineCode" placeholder="DCXA" /></label>
        <label>Fuel type
          <select name="fuelType" [(ngModel)]="v.fuelType">
            @for (t of fuelTypes; track t) { <option [value]="t">{{ t }}</option> }
          </select>
        </label>
        <label>Tank capacity (L) *<input type="number" name="tank" [(ngModel)]="v.tankLiters" required min="10" max="200" /></label>
        <label>First registration *<input type="date" name="firstReg" [(ngModel)]="v.firstRegistration" required /></label>
        <label>Current odometer (km) *<input type="number" name="mileage" [(ngModel)]="v.currentMileage" required min="0" /></label>
        <label>Bought on (if used)<input type="date" name="purchaseDate" [(ngModel)]="v.purchaseDate" /></label>
        <label>Odometer when bought (km)<input type="number" name="purchaseMileage" [(ngModel)]="v.purchaseMileage" min="0" /></label>
        <label class="span-2">VIN<input name="vin" [(ngModel)]="v.vin" maxlength="17" /></label>
        <label class="span-2">Notes<textarea name="notes" rows="2" [(ngModel)]="v.notes"></textarea></label>
        <p class="hint span-2">Services with no record yet are counted from the first registration date at 0 km. For a car bought used, they are assumed done on schedule up to the purchase.</p>
        @if (f.submitted && f.invalid) { <p class="form-error span-2" role="alert">Please fill in all fields marked *.</p> }
        <div class="modal-actions span-2">
          <button type="button" class="btn ghost" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn primary">Save</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class VehicleForm {
  vehicle = input.required<Vehicle>();
  closed = output<void>();
  saved = output<Vehicle>();

  private data = inject(DataService);
  private notify = inject(NotifyService);
  fuelTypes = FUEL_TYPES;
  maxYear = new Date().getFullYear() + 1;

  save(v: Vehicle) {
    const saved = this.data.saveVehicle({
      ...v,
      make: v.make.trim(),
      model: v.model.trim(),
      plate: v.plate.trim().toUpperCase(),
      year: Number(v.year),
      tankLiters: Number(v.tankLiters),
      currentMileage: Number(v.currentMileage),
      purchaseDate: v.purchaseDate || undefined,
      purchaseMileage: v.purchaseMileage || v.purchaseMileage === 0 ? Number(v.purchaseMileage) : undefined,
    });
    this.notify.ok(`${saved.make} ${saved.model} saved.`);
    this.saved.emit(saved);
    this.closed.emit();
  }
}
