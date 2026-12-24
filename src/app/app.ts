import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { DataService } from './core/data.service';
import { NotifyService } from './shared/notify.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './app.html',
})
export class App {
  data = inject(DataService);
  notify = inject(NotifyService);
  menuOpen = signal(false);

  readonly nav = [
    { path: '/dashboard', label: 'Dashboard', icon: '▦' },
    { path: '/vehicles', label: 'Vehicles', icon: '🚗' },
    { path: '/fuel', label: 'Fuel', icon: '⛽' },
    { path: '/maintenance', label: 'Service history', icon: '🔧' },
    { path: '/reminders', label: 'Upcoming services', icon: '⏰' },
    { path: '/expenses', label: 'Expenses', icon: '📊' },
    { path: '/settings', label: 'Settings & backup', icon: '⚙' },
  ];

  constructor() {
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.menuOpen.set(false));
  }
}
