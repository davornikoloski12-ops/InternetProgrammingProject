import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { ConsumptionSegment } from '../core/fuel-consumption';
import { MoneyPipe } from './money.pipe';

/** Full-tank-to-full-tank segments with their reliability (algorithm A output). */
@Component({
  selector: 'app-segments-table',
  imports: [DatePipe, DecimalPipe, MoneyPipe],
  template: `
    @if (segments().length) {
      <div class="table-wrap">
        <table class="table">
          <caption class="sr-only">Consumption between full tanks</caption>
          <thead>
            <tr>
              <th scope="col">Between full tanks</th>
              <th scope="col" class="num">Distance</th>
              <th scope="col" class="num">Litres</th>
              <th scope="col" class="num">L/100km</th>
              <th scope="col" class="num">Cost/km</th>
              <th scope="col">Reliable?</th>
            </tr>
          </thead>
          <tbody>
            @for (s of ordered(); track s.toId) {
              <tr [class.unreliable]="!s.reliable">
                <td class="nowrap">{{ s.fromDate | date: 'd MMM' }} → {{ s.toDate | date: 'd MMM y' }}
                  @if (s.partials) { <span class="tag muted-tag">+{{ s.partials }} partial</span> }
                </td>
                <td class="num">{{ s.distance | number }} km</td>
                <td class="num">{{ s.liters | number: '1.1-1' }}</td>
                <td class="num"><strong>{{ s.consumption !== null ? (s.consumption | number: '1.2-2') : '—' }}</strong></td>
                <td class="num">{{ s.costPerKm | money: 2 }}</td>
                <td>
                  @if (s.reliable) {
                    <span class="status-pill ok">Yes</span>
                  } @else {
                    <span class="status-pill due-soon">No</span>
                    <span class="reason">{{ s.reasons.join(' ') }}</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="muted">Consumption needs at least two full-tank fill-ups.</p>
    }
  `,
})
export class SegmentsTable {
  segments = input.required<ConsumptionSegment[]>();
  ordered = () => [...this.segments()].reverse();
}
