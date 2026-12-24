import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard · AutoCare',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'vehicles',
    title: 'Vehicles · AutoCare',
    loadComponent: () => import('./pages/vehicles/vehicles').then((m) => m.Vehicles),
  },
  {
    // Route with a parameter: one car's detail page.
    path: 'vehicles/:id',
    title: 'Vehicle · AutoCare',
    loadComponent: () => import('./pages/vehicle-detail/vehicle-detail').then((m) => m.VehicleDetail),
  },
  {
    path: 'fuel',
    title: 'Fuel · AutoCare',
    loadComponent: () => import('./pages/fuel/fuel').then((m) => m.Fuel),
  },
  {
    path: 'maintenance',
    title: 'Service history · AutoCare',
    loadComponent: () => import('./pages/maintenance/maintenance').then((m) => m.Maintenance),
  },
  {
    path: 'reminders',
    title: 'Upcoming services · AutoCare',
    loadComponent: () => import('./pages/reminders/reminders').then((m) => m.Reminders),
  },
  {
    path: 'expenses',
    title: 'Expenses · AutoCare',
    loadComponent: () => import('./pages/expenses/expenses').then((m) => m.Expenses),
  },
  {
    path: 'settings',
    title: 'Settings & backup · AutoCare',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
  },
  {
    path: '**',
    title: 'Not found · AutoCare',
    loadComponent: () => import('./pages/not-found').then((m) => m.NotFound),
  },
];
