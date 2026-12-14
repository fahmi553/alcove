import { effect, inject, signal } from '@angular/core';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import type { Workspace } from '../../model/workspace.model';

// Share the workspace loading behavior between the dashboard and the workspace page.
export function injectPersonalWorkspaceState() {
  const signedIn = inject(Session).signedIn;
  const workspaces = inject(WorkspaceService);
  const workspace = signal<Workspace | null>(null);
  const status = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');

  effect(onCleanup => {
    workspace.set(null);
    status.set('loading');
    if (!signedIn()) return;

    const request = workspaces.getPersonalWorkspace().subscribe({
      next: ({ data }) => {
        workspace.set(data);
        status.set('ready');
      },
      error: error => status.set(error.status === 404 ? 'missing' : 'error'),
    });
    onCleanup(() => request.unsubscribe());
  });

  return { signedIn, workspace: workspace.asReadonly(), status: status.asReadonly() };
}
