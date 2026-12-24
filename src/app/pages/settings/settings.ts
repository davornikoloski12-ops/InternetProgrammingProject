import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../core/data.service';
import { ValidationResult, validateBackup } from '../../core/validate-backup';
import { NotifyService } from '../../shared/notify.service';

@Component({
  selector: 'app-settings',
  imports: [FormsModule],
  templateUrl: './settings.html',
})
export class Settings {
  data = inject(DataService);
  private notify = inject(NotifyService);
  private http = inject(HttpClient);

  readonly currencies = ['MKD', 'EUR', 'USD', 'GBP', 'CHF'];

  /** Result of checking the chosen file – shown as a preview or as a list of errors. */
  check = signal<ValidationResult | null>(null);
  fileName = signal('');

  export() {
    const blob = new Blob([JSON.stringify(this.data.snapshot(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `autocare-backup-${this.data.today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.notify.ok('Backup downloaded.');
  }

  async pick(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.fileName.set(file.name);
    this.check.set(validateBackup(await file.text()));
    if (!this.check()!.ok) this.notify.error('The file has errors – nothing was imported.');
  }

  /** Loads the invented example history (public/data/demo-records.json) into the same checked preview as an import. */
  async loadExample() {
    try {
      const text = await firstValueFrom(this.http.get('data/demo-records.json', { responseType: 'text' }));
      this.fileName.set('Example data (demo-records.json)');
      this.check.set(validateBackup(text));
      if (!this.check()!.ok) this.notify.error('The example file has errors – nothing was imported.');
    } catch {
      this.notify.error('The example data could not be loaded.');
    }
  }

  confirmImport() {
    const result = this.check();
    if (!result?.ok || !result.data) return;
    this.data.apply(result.data);
    this.check.set(null);
    this.notify.ok('Backup imported.');
  }

  async reset() {
    if (!confirm('Delete everything you entered and load the original dataset again?')) return;
    await this.data.resetToDataset();
    this.notify.ok('Original dataset loaded.');
  }
}
