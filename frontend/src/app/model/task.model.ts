export interface Task {
  id: number;
  title: string;
  completed: boolean;
  due_date: string | null;
  source_note_id: number | null;
}
