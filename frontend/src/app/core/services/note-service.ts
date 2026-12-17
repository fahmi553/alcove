import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Note, NoteDraft, NotePage } from '../../model/note.model';

@Injectable({ providedIn: 'root' })
export class NoteService {
  private readonly http = inject(HttpClient);
  private readonly headers = { Accept: 'application/json' };

  // Use the same note API for personal and shared workspaces.
  private url(workspace?: string) {
    const scope = workspace === undefined ? 'personal' : `shared/${encodeURIComponent(workspace)}`;
    return `/api/v1/workspaces/${scope}/notes`;
  }

  // Fetch one page of note summaries.
  list(page: number, search: string, tag: number | null, workspace?: string) {
    const params: Record<string, string | number> = search ? { page, q: search } : { page };
    if (tag !== null) params['tag'] = tag;
    return this.http.get<NotePage>(this.url(workspace), { headers: this.headers, params });
  }

  // Browse notes that can still be restored.
  listTrash(page: number, workspace?: string) {
    return this.http.get<NotePage>(`${this.url(workspace)}/trash`, { headers: this.headers, params: { page } });
  }

  moveToTrash(id: number, workspace?: string) {
    return this.http.delete<void>(`${this.url(workspace)}/${id}`, { headers: this.headers });
  }

  restore(id: number, workspace?: string) {
    return this.http.post<void>(`${this.url(workspace)}/${id}/restore`, null, { headers: this.headers });
  }

  // Remove a saved tag from the personal workspace.
  deleteTag(id: number) {
    return this.http.delete<void>(`${this.url()}/tags/${id}`, { headers: this.headers });
  }

  // Fetch the full note for the editor.
  open(id: number, workspace?: string) {
    return this.http.get<{ data: Note }>(`${this.url(workspace)}/${id}`, { headers: this.headers });
  }

  // Update the pin independently of any unsaved edits.
  setPinned(id: number, pinned: boolean, workspace?: string) {
    return this.http.patch<{ data: Note }>(`${this.url(workspace)}/${id}`, { pinned }, { headers: this.headers });
  }

  // Persist a new note or update the currently open note.
  save(id: number | null, draft: NoteDraft, workspace?: string) {
    const options = { headers: this.headers };
    return id === null
      ? this.http.post<{ data: Note }>(this.url(workspace), draft, options)
      : this.http.patch<{ data: Note }>(`${this.url(workspace)}/${id}`, draft, options);
  }
}
