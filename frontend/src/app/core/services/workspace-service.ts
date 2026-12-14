import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { PersonalWorkspaceResponse } from '../../model/workspace.model';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly http = inject(HttpClient);

  // The server resolves ownership from the current session.
  getPersonalWorkspace() {
    return this.http.get<PersonalWorkspaceResponse>('/api/v1/workspaces/personal', {
      headers: { Accept: 'application/json' },
    });
  }
}
