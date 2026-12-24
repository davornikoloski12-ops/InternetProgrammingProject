import { Component, computed, input } from '@angular/core';
import { MoneyPipe } from './money.pipe';

export interface ChartBar {
  label: string;
  segments: { value: number; color: string; name: string }[];
}

/** Lightweight stacked bar chart (pure SVG/CSS, no chart library needed). */
@Component({
  selector: 'app-bar-chart',
  imports: [MoneyPipe],
  template: `
    @if (hasData()) {
      <div class="chart" [style.height.px]="height()">
        <div class="chart-grid">
          @for (t of ticks(); track t) {
            <div class="chart-tick" [style.bottom.%]="(t / max()) * 100">
              <span>{{ t | money: 0 }}</span>
            </div>
          }
        </div>
        <div class="chart-bars">
          @for (b of bars(); track b.label) {
            <div class="chart-col" [title]="tooltip(b)">
              <div class="chart-stack" [style.height.%]="(total(b) / max()) * 100">
                @for (s of b.segments; track s.name) {
                  @if (s.value > 0) {
                    <div class="chart-seg" [style.background]="s.color" [style.flex-grow]="s.value"></div>
                  }
                }
              </div>
              <div class="chart-label">{{ b.label }}</div>
            </div>
          }
        </div>
      </div>
      <div class="chart-legend">
        @for (l of legend(); track l.name) {
          <span><i [style.background]="l.color"></i>{{ l.name }}</span>
        }
      </div>
    } @else {
      <p class="muted">No costs recorded in this period yet.</p>
    }
  `,
})
export class BarChart {
  bars = input.required<ChartBar[]>();
  height = input(240);

  hasData = computed(() => this.bars().some((b) => this.total(b) > 0));

  total = (b: ChartBar) => b.segments.reduce((s, x) => s + x.value, 0);

  max = computed(() => {
    const m = Math.max(0, ...this.bars().map((b) => this.total(b)));
    if (m === 0) return 1;
    const mag = Math.pow(10, Math.floor(Math.log10(m)));
    const step = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((s) => m / s <= 5) ?? mag * 10;
    return Math.ceil(m / step) * step;
  });

  ticks = computed(() => {
    const max = this.max();
    return [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  });

  legend = computed(() => {
    const seen = new Map<string, string>();
    this.bars().forEach((b) => b.segments.forEach((s) => seen.set(s.name, s.color)));
    return [...seen].map(([name, color]) => ({ name, color }));
  });

  tooltip(b: ChartBar) {
    return `${b.label}\n` + b.segments.map((s) => `${s.name}: ${s.value.toFixed(2)}`).join('\n');
  }
}
