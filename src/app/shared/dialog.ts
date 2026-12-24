import { AfterViewInit, Component, ElementRef, inject, input, OnDestroy, output } from '@angular/core';

let counter = 0;

/**
 * Accessible modal dialog:
 *  - role="dialog" + aria-modal + aria-labelledby
 *  - focus moves into the dialog on open and back to the button that opened it on close
 *  - Tab / Shift+Tab stay inside the dialog, Esc closes it
 */
@Component({
  selector: 'app-dialog',
  template: `
    <div class="modal-backdrop" (click)="closed.emit()">
      <div class="modal" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId"
           (click)="$event.stopPropagation()" (keydown)="onKey($event)">
        <div class="modal-head">
          <h2 [id]="titleId">{{ heading() }}</h2>
          <button type="button" class="icon-btn" aria-label="Close dialog" (click)="closed.emit()">✕</button>
        </div>
        <ng-content />
      </div>
    </div>
  `,
})
export class Dialog implements AfterViewInit, OnDestroy {
  heading = input.required<string>();
  closed = output<void>();

  titleId = `dialog-title-${++counter}`;
  private host = inject(ElementRef<HTMLElement>);
  private previous = document.activeElement as HTMLElement | null;

  ngAfterViewInit() {
    const first = this.focusable().find((el) => el.tagName !== 'BUTTON') ?? this.focusable()[0];
    setTimeout(() => first?.focus());
  }

  ngOnDestroy() {
    this.previous?.focus?.();
  }

  onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.closed.emit();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = this.focusable();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  }

  private focusable(): HTMLElement[] {
    return Array.from(
      (this.host.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])',
      ),
    );
  }
}
