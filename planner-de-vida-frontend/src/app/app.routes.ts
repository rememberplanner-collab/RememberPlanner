import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: () => import('./features/login/login').then(m => m.Login) },
  { path: 'signup', loadComponent: () => import('./features/signup/signup').then(m => m.Signup) },
  { path: 'confirm-email', loadComponent: () => import('./features/confirm-email/confirm-email').then(m => m.ConfirmEmail) },
  { path: 'today', canActivate: [authGuard], loadComponent: () => import('./features/today/today').then(m => m.Today) },
  { path: 'weekly-planner', canActivate: [authGuard], loadComponent: () => import('./features/weekly-planner/weekly-planner').then(m => m.WeeklyPlanner) },
  { path: 'monthly-planner', canActivate: [authGuard], loadComponent: () => import('./features/monthly-planner/monthly-planner').then(m => m.MonthlyPlanner) },
  { path: 'habits', canActivate: [authGuard], loadComponent: () => import('./features/habits/habits').then(m => m.Habits) },
  { path: 'notes', canActivate: [authGuard], loadComponent: () => import('./features/notes/notes').then(m => m.Notes) },
  { path: 'medications', canActivate: [authGuard], loadComponent: () => import('./features/medications/medications').then(m => m.Medications) },
  { path: 'metric', canActivate: [authGuard], loadComponent: () => import('./features/metric/metric').then(m => m.Metric) },
  { path: '**', redirectTo: 'login' }
];
