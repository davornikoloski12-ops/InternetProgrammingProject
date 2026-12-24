import { ForecastStatus } from '../core/service-forecast';

/** Status is always written as text, never shown by colour alone. */
export function statusLabel(s: ForecastStatus): string {
  return s === 'overdue' ? 'Overdue' : s === 'due-soon' ? 'Due soon' : 'OK';
}
