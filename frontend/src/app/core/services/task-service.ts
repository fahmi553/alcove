import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Task, TaskHistoryPage, TaskStep, TaskUpdateResponse } from '../../model/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/v1/workspaces/personal/tasks';
  private readonly options = { headers: { Accept: 'application/json' } };

  list() {
    return this.http.get<{ data: Task[] }>(this.url, this.options);
  }

  completedHistory(page: number) {
    return this.http.get<TaskHistoryPage>(`${this.url}/completed-history`, {
      ...this.options,
      params: { page },
    });
  }

  create(title: string, sourceNoteId?: number, details?: Pick<Task, 'due_date' | 'repeat_mode' | 'repeat_rule' | 'priority'>) {
    const task = { title, ...details, ...(sourceNoteId === undefined ? {} : { source_note_id: sourceNoteId }) };
    return this.http.post<{ data: Task }>(this.url, task, this.options);
  }

  update(
    id: number,
    changes: Partial<Pick<Task, 'title' | 'completed' | 'in_progress' | 'due_date' | 'source_note_id' | 'priority' | 'repeat_mode' | 'repeat_rule'>>
      & { completed_on?: string },
  ) {
    return this.http.patch<TaskUpdateResponse>(`${this.url}/${id}`, changes, this.options);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`, this.options);
  }

  addStep(taskId: number, title: string) {
    return this.http.post<{ data: TaskStep }>(`${this.url}/${taskId}/steps`, { title }, this.options);
  }

  updateStep(taskId: number, stepId: number, completed: boolean) {
    return this.http.patch<{ data: TaskStep }>(`${this.url}/${taskId}/steps/${stepId}`, { completed }, this.options);
  }
}
