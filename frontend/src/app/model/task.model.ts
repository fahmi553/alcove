export const taskPriorities = ['high', 'medium', 'low'] as const;
export type TaskPriority = (typeof taskPriorities)[number];

export interface Task {
  id: number;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  due_date: string | null;
  source_note_id: number | null;
  source_note_title?: string | null;
}
