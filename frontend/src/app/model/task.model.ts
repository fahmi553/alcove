export interface Task {
  id: number;
  title: string;
  completed: boolean;
  due_date: string | null;
}
