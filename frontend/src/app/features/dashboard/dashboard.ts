import { Component, effect, inject, signal } from '@angular/core';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import type { Workspace } from '../../model/workspace.model';

@Component({
  imports: [],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly workspaces = inject(WorkspaceService);
  protected readonly signedIn = inject(Session).signedIn;
  protected readonly personalWorkspace = signal<Workspace | null>(null);
  protected readonly workspaceState = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');

  // Load the workspace after session confirmation and discard it on sign-out.
  constructor() {
    effect(onCleanup => {
      this.personalWorkspace.set(null);
      this.workspaceState.set('loading');
      if (!this.signedIn()) return;

      const request = this.workspaces.getPersonalWorkspace().subscribe({
        next: ({ data }) => {
          this.personalWorkspace.set(data);
          this.workspaceState.set('ready');
        },
        error: error => this.workspaceState.set(error.status === 404 ? 'missing' : 'error'),
      });
      onCleanup(() => request.unsubscribe());
    });
  }
}
