import { Injectable, signal } from '@angular/core';

/** Short status messages ("Saved", "Import failed"), shown as a toast and read out by screen readers (aria-live). */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  readonly message = signal<{ text: string; kind: 'ok' | 'error' } | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  ok(text: string) {
    this.show(text, 'ok');
  }

  error(text: string) {
    this.show(text, 'error');
  }

  private show(text: string, kind: 'ok' | 'error') {
    clearTimeout(this.timer);
    this.message.set({ text, kind });
    this.timer = setTimeout(() => this.message.set(null), 4000);
  }
}
