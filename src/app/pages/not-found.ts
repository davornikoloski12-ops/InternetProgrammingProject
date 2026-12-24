import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="card empty">
      <h1>Page not found</h1>
      <p class="muted">This page doesn't exist.</p>
      <a class="btn primary" routerLink="/dashboard">Go to the dashboard</a>
    </div>
  `,
})
export class NotFound {}
