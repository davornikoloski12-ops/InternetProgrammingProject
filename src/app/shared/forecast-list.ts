import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ServiceForecast } from '../core/service-forecast';
import { statusLabel } from './status-label';

/** Compact list of service forecasts (dashboard, vehicle page). */
@Component({
  selector: 'app-forecast-list',
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    <ul class="forecast-list">
      @for (f of forecasts(); track f.schedule.id) {
        <li class="reminder-row">
          <div class="reminder-info">
            <strong>{{ f.schedule.serviceType }}</strong>
            @if (showVehicle()) { <span class="muted small">{{ f.vehicle.make }} {{ f.vehicle.model }}</span> }
            <span class="small" [class]="'text-' + f.status">{{ f.message }}</span>
            @if (f.kmDueRange && f.status !== 'overdue') {
              <span class="muted small">Between {{ f.kmDueRange[0] | date: 'd MMM' }} and {{ f.kmDueRange[1] | date: 'd MMM y' }}, depending on driving</span>
            }
            @if (f.baseline.beforePurchase) {
              <span class="muted small">No record since we bought it – assumed done on schedule before that</span>
            } @else if (!f.baseline.fromRecord) {
              <span class="muted small">No record yet – counted from the new car</span>
            }
          </div>
          <span class="status-pill" [class]="f.status">{{ label(f.status) }}</span>
          <div class="progress" role="progressbar" [attr.aria-valuenow]="f.progress | number: '1.0-0'" aria-valuemin="0" aria-valuemax="100"
               [attr.aria-label]="f.schedule.serviceType + ' interval used'">
            <div [class]="'bar ' + f.status" [style.width.%]="f.progress"></div>
          </div>
        </li>
      } @empty {
        <li class="muted">No service intervals yet. <a routerLink="/reminders" class="link">Add one</a>.</li>
      }
    </ul>
  `,
})
export class ForecastList {
  forecasts = input.required<ServiceForecast[]>();
  showVehicle = input(false);
  label = statusLabel;
}
