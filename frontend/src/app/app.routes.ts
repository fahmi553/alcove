import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'workspaces/personal',
    loadComponent: () => import('./features/personal-workspace/personal-workspace').then((m) => m.PersonalWorkspace),
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/register/register').then((m) => m.Register),
  }
];
