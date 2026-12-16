import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { PersonalWorkspaceResponse, Workspace } from '../../model/workspace.model';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly http = inject(HttpClient);
  private readonly sharedUrl = '/api/v1/workspaces/shared';
  private readonly options = { headers: { Accept: 'application/json' } };

  // The server resolves ownership from the current session.
  getPersonalWorkspace() {
    return this.http.get<PersonalWorkspaceResponse>('/api/v1/workspaces/personal', {
      headers: { Accept: 'application/json' },
    });
  }

  listShared() {
    return this.http.get<{ data: Workspace[] }>(this.sharedUrl, this.options);
  }

  getShared(id: number) {
    return this.http.get<{ data: Workspace }>(`${this.sharedUrl}/${id}`, this.options);
  }

  createShared(name: string) {
    return this.http.post<{ data: Workspace }>(this.sharedUrl, { name }, this.options);
  }
}
