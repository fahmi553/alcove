import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { PersonalWorkspaceResponse, Workspace, WorkspaceInvitation } from '../../model/workspace.model';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly http = inject(HttpClient);
  private readonly sharedUrl = '/api/v1/workspaces/shared';
  private readonly invitationsUrl = '/api/v1/workspace-invitations';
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

  invite(id: number, email: string) {
    return this.http.post<void>(`${this.sharedUrl}/${id}/invitations`, { email }, this.options);
  }

  listInvitations() {
    return this.http.get<{ data: WorkspaceInvitation[] }>(this.invitationsUrl, this.options);
  }

  respondToInvitation(id: number, decision: 'accept' | 'decline') {
    return this.http.patch<{ data: Workspace } | null>(`${this.invitationsUrl}/${id}`, { decision }, this.options);
  }

  removeMember(workspaceId: number, memberId: number) {
    return this.http.delete<void>(`${this.sharedUrl}/${workspaceId}/members/${memberId}`, this.options);
  }

  leave(workspaceId: number) {
    return this.http.delete<void>(`${this.sharedUrl}/${workspaceId}/membership`, this.options);
  }
}
