export const taskPriorities = ['high', 'medium', 'low'] as const;
export type TaskPriority = (typeof taskPriorities)[number];
export type TaskRepeat = 'weekly_fixed' | 'weekly_after_completion';
export type TaskRepeatRule =
  | { kind: 'interval' | 'after_completion'; every: number; unit: 'days' | 'weeks' }
  | { kind: 'weekdays'; weekdays: number[] };
export type TaskStatus = 'todo' | 'in-progress' | 'done';

export interface TaskStep {
  id: number;
  title: string;
  completed: boolean;
}

export interface Task {
  id: number;
  title: string;
  completed: boolean;
  in_progress: boolean;
  completed_at?: string | null;
  priority: TaskPriority;
  repeat_mode: TaskRepeat | null;
  repeat_rule?: TaskRepeatRule | null;
  due_date: string | null;
  source_note_id: number | null;
  source_note_title?: string | null;
  steps: TaskStep[];
}

export interface TaskUpdateResponse {
  data: Task;
  repeat?: { next?: Task; removed_id?: number; kept_next?: boolean };
}

export interface TaskHistoryPage {
  data: Task[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}
