export const taskPriorities = ['high', 'medium', 'low'] as const;
export type TaskPriority = (typeof taskPriorities)[number];
export type TaskRepeat = 'weekly_fixed' | 'weekly_after_completion';

export interface Task {
  id: number;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  repeat_mode: TaskRepeat | null;
  due_date: string | null;
  source_note_id: number | null;
  source_note_title?: string | null;
}

export interface TaskUpdateResponse {
  data: Task;
  repeat?: { next?: Task; removed_id?: number; kept_next?: boolean };
}
