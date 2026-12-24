import { inject, Pipe, PipeTransform } from '@angular/core';
import { DataService } from '../core/data.service';

/** Formats a number using the currency chosen in settings. Usage: {{ 12.5 | money }} */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private data = inject(DataService);
  private cache = new Map<string, Intl.NumberFormat>();

  transform(value: number | null | undefined, decimals = 2): string {
    if (value === null || value === undefined || isNaN(value)) return '—';
    const currency = this.data.settings().currency || 'EUR';
    const key = `${currency}-${decimals}`;
    let fmt = this.cache.get(key);
    if (!fmt) {
      try {
        fmt = new Intl.NumberFormat('en-GB', {
          style: 'currency',
          currency,
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });
      } catch {
        fmt = new Intl.NumberFormat('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      }
      this.cache.set(key, fmt);
    }
    return fmt.format(value);
  }
}
