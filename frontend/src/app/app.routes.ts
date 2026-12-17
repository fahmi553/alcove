import { Routes } from '@angular/router';
import { unsavedChangesGuard } from './core/guards/unsaved-changes';

export const routes: Routes = [
  {
    path: 'workspaces/personal/tasks',
    loadComponent: () => import('./features/tasks/tasks').then((m) => m.Tasks),
  },
  {
    path: 'workspaces/personal/notes',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./features/notes/notes').then((m) => m.Notes),
  },
  {
    path: 'workspaces/personal',
    loadComponent: () => import('./features/personal-workspace/personal-workspace').then((m) => m.PersonalWorkspace),
  },
  {
    path: 'workspaces/shared/:id/notes',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./features/notes/notes').then(m => m.Notes),
  },
  {
    path: 'workspaces/shared/:id',
    loadComponent: () => import('./features/shared-workspace/shared-workspace').then(m => m.SharedWorkspace),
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
