import { DatePipe, formatDate, NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { defer, finalize, map, repeat, timer, type Observable, type Subscription } from 'rxjs';
import { Session } from '../../core/auth/session';
import { NoteService } from '../../core/services/note-service';
import { TaskService } from '../../core/services/task-service';
import type { NotePage, NoteSummary } from '../../model/note.model';
import { taskPriorities, type Task, type TaskBoardStatus, type TaskPriority, type TaskRepeat, type TaskStep } from '../../model/task.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Dropdown } from '../../shared/dropdown/dropdown';

type TaskSort = 'date' | 'priority';

const boardColumns = [
  { status: 'todo', label: 'To do' },
  { status: 'in-progress', label: 'In progress' },
  { status: 'done', label: 'Done' },
] as const;

@Component({
  selector: 'app-tasks',
  imports: [RouterLink, ReactiveFormsModule, NgTemplateOutlet, DatePipe, TitleCasePipe, ButtonModule, DialogModule, InputTextModule, MenuModule, Dropdown],
  templateUrl: './tasks.html',
})
export class Tasks {
  private readonly service = inject(TaskService);
  private readonly notes = inject(NoteService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmation = inject(Confirmation);
  private readonly tasks = signal<Task[]>([]);
  private sourceNotesRequest?: Subscription;
  private sourceNoteQuery = '';
  protected readonly signedIn = inject(Session).signedIn;
  protected readonly sortControl = new FormControl<TaskSort>('date', { nonNullable: true });
  private readonly sort = toSignal(this.sortControl.valueChanges, { initialValue: this.sortControl.value });
  protected readonly sortOptions = [
    { label: 'Due date', value: 'date' as const },
    { label: 'Priority', value: 'priority' as const },
  ];
  private readonly sortedTasks = computed(() => {
    const sort = this.sort();
    return [...this.tasks()].sort((first, second) => {
      const byDate = first.due_date === second.due_date ? 0
        : first.due_date === null ? 1 : second.due_date === null ? -1
          : first.due_date.localeCompare(second.due_date);
      const byPriority = taskPriorities.indexOf(first.priority) - taskPriorities.indexOf(second.priority);
      return sort === 'date' ? byDate || byPriority : byPriority || byDate;
    });
  });
  protected readonly openTasks = computed(() => this.sortedTasks().filter(task => !task.completed));
  protected readonly completedTasks = computed(() => this.tasks().filter(task => task.completed));
  protected readonly completedSteps = computed(() => new Map(
    this.tasks().map(task => [task.id, task.steps.filter(step => step.completed).length]),
  ));
  protected readonly newTitle = new FormControl('', { nonNullable: true });
  protected readonly editTitle = new FormControl('', { nonNullable: true });
  protected readonly editDueDate = new FormControl('', { nonNullable: true });
  protected readonly priorities = taskPriorities.map(value => ({
    value,
    label: value.charAt(0).toUpperCase() + value.slice(1),
  }));
  protected readonly editPriority = new FormControl<TaskPriority>('medium', { nonNullable: true });
  protected readonly editRepeat = new FormControl<TaskRepeat | ''>('', { nonNullable: true });
  protected readonly repeatOptions = [
    { label: 'Does not repeat', value: '' as const },
    { label: 'Weekly on the due date’s weekday', value: 'weekly_fixed' as const },
    { label: 'One week after completion', value: 'weekly_after_completion' as const },
  ];
  protected readonly noteSearch = new FormControl('', { nonNullable: true });
  protected readonly selectedSource = signal<Pick<NoteSummary, 'id' | 'title'> | null>(null);
  protected readonly noteChoices = signal<NotePage | null>(null);
  protected readonly loadingNoteChoices = signal(false);
  protected readonly noteChoicesError = signal('');
  protected readonly editingId = signal<number | null>(null);
  protected readonly creating = signal(false);
  protected readonly detailsOpen = computed(() => this.creating() || this.editingId() !== null);
  protected readonly editingTask = computed(() => this.tasks().find(task => task.id === this.editingId()));
  protected readonly listActions = computed(() => new Map(this.tasks().map(task => [task.id, [{
    label: 'Delete task',
    icon: 'pi pi-trash',
    command: () => this.remove(task),
  }] satisfies MenuItem[]])));
  protected readonly busy = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal('');
  protected readonly feedback = signal('');
  protected readonly views = ['All', 'Today', 'Upcoming', 'Board'] as const;
  protected readonly view = signal<(typeof this.views)[number]>('All');
  protected readonly board = computed(() => {
    const tasks = this.sortedTasks();
    return boardColumns.map(column => ({
      ...column,
      cards: tasks.filter(task => this.boardStatus(task) === column.status).map(task => ({
        task,
        moves: boardColumns.filter(target => target.status !== column.status).map((target): MenuItem => ({
          label: target.label,
          command: () => this.moveTask(task, target.status),
        })),
      })),
    }));
  });
  // Refresh at local midnight so an open Tasks page follows the calendar day.
  protected readonly today = toSignal(defer(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    return timer(midnight);
  }).pipe(repeat(), map(() => formatDate(new Date(), 'yyyy-MM-dd', 'en-US'))), {
    initialValue: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
  });
  // Planning views include open tasks with a date in the selected range.
  protected readonly overdueTasks = computed(() => {
    const today = this.today();
    return this.openTasks().filter(task => task.due_date && task.due_date < today);
  });
  protected readonly dueTodayTasks = computed(() => {
    const today = this.today();
    return this.openTasks().filter(task => task.due_date === today);
  });
  protected readonly upcomingTasks = computed(() => {
    const today = this.today();
    return this.openTasks()
      .filter(task => task.due_date !== null && task.due_date > today);
  });

  constructor() {
    effect(() => {
      if (this.signedIn()) {
        untracked(() => this.load());
      } else {
        this.tasks.set([]);
        this.loaded.set(false);
        this.view.set('All');
        this.sortControl.reset();
        this.error.set('');
        this.feedback.set('');
        this.newTitle.reset();
        this.cancelEdit();
      }
    });
  }

  protected load(): void {
    this.run(this.service.list(), ({ data }) => {
      this.tasks.set(data);
      this.loaded.set(true);
    }, 'Could not load tasks. Try again.');
  }

  protected add(): void {
    const title = this.newTitle.value.trim();
    if (!title) return;

    this.run(this.service.create(title), ({ data }) => {
      this.tasks.update(tasks => [...tasks, data]);
      this.newTitle.reset();
    }, 'Could not add the task. Try again.');
  }

  protected startEdit(task: Task): void {
    this.error.set('');
    this.editTitle.setValue(task.title);
    this.editDueDate.setValue(task.due_date ?? '');
    this.editPriority.setValue(task.priority);
    this.editRepeat.setValue(task.repeat_mode ?? '');
    this.selectedSource.set(task.source_note_id === null ? null : {
      id: task.source_note_id,
      title: task.source_note_title ?? 'Linked note',
    });
    this.noteSearch.reset();
    this.noteChoices.set(null);
    this.editingId.set(task.id);
  }

  protected startCreate(): void {
    this.error.set('');
    this.editTitle.setValue(this.newTitle.value);
    this.noteSearch.reset();
    this.creating.set(true);
  }

  protected cancelEdit(): void {
    this.creating.set(false);
    this.editingId.set(null);
    this.editTitle.reset();
    this.editDueDate.reset();
    this.editPriority.reset();
    this.editRepeat.reset();
    this.sourceNotesRequest?.unsubscribe();
    this.selectedSource.set(null);
    this.noteChoices.set(null);
  }

  // Search active workspace notes using the same pagination as Notes.
  protected searchSourceNotes(): void {
    this.sourceNoteQuery = this.noteSearch.value.trim();
    this.loadSourceNotes(1);
  }

  protected loadSourceNotes(page: number): void {
    this.sourceNotesRequest?.unsubscribe();
    this.loadingNoteChoices.set(true);
    this.noteChoicesError.set('');
    this.sourceNotesRequest = this.notes.list(page, this.sourceNoteQuery, null).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingNoteChoices.set(false)),
    ).subscribe({
      next: results => this.noteChoices.set(results),
      error: () => this.noteChoicesError.set('Could not load notes. Try again.'),
    });
  }

  protected saveDetails(): void {
    const title = this.editTitle.value.trim();
    if (!title) return;

    const task = this.editingTask();
    const sourceNoteId = this.selectedSource()?.id ?? null;
    const repeatMode = this.editRepeat.value || null;
    if (repeatMode === 'weekly_fixed' && !this.editDueDate.value) {
      this.error.set('Set a due date for a fixed weekly repeat.');
      return;
    }

    const dueDate = this.editDueDate.value || null;
    if (this.creating()) {
      this.run(this.service.create(title, sourceNoteId ?? undefined, {
        due_date: dueDate,
        priority: this.editPriority.value,
        repeat_mode: repeatMode,
      }), ({ data }) => {
        this.tasks.update(tasks => [...tasks, data]);
        this.newTitle.reset();
        this.cancelEdit();
      }, 'Could not add the task. Try again.');
      return;
    }
    if (!task) return;

    const changes = {
      title,
      due_date: dueDate,
      ...(task.priority !== this.editPriority.value ? { priority: this.editPriority.value } : {}),
      ...(task.repeat_mode !== repeatMode ? { repeat_mode: repeatMode } : {}),
      ...(task.source_note_id !== sourceNoteId ? { source_note_id: sourceNoteId } : {}),
    };
    this.run(this.service.update(task.id, changes), ({ data }) => {
      this.replace(data);
      this.cancelEdit();
    }, 'Could not save the task. Try again.');
  }

  protected toggle(task: Task): void {
    void this.moveTask(task, task.completed ? 'todo' : 'done');
  }

  private boardStatus(task: Task): TaskBoardStatus {
    return task.completed ? 'done' : task.in_progress ? 'in-progress' : 'todo';
  }

  // List controls and board moves use the same completion rules.
  private async moveTask(task: Task, target: TaskBoardStatus): Promise<void> {
    if (this.busy() || target === this.boardStatus(task)) return;

    const unfinished = task.steps.length - (this.completedSteps().get(task.id) ?? 0);
    const completed = target === 'done';
    const inProgress = target === 'in-progress';
    if (completed && unfinished > 0) {
      const count = unfinished === 1 ? '1 step is still open.' : `${unfinished} steps are still open.`;
      const confirmed = await this.confirmation.ask({
        title: 'Complete this task?',
        message: `${count} Completing the task leaves unfinished steps unchecked.`
          + (task.repeat_mode ? ' If the next occurrence hasn’t been scheduled yet, completing this task schedules it.' : ''),
        confirmLabel: 'Complete task',
        destructive: false,
      });
      if (!confirmed || this.destroyRef.destroyed) return;
    }

    const changes = {
      completed,
      ...(inProgress !== task.in_progress ? { in_progress: inProgress } : {}),
      ...(completed && task.repeat_mode ? { completed_on: this.today() } : {}),
    };
    this.run(this.service.update(task.id, changes), ({ data, repeat }) => {
      this.tasks.update(tasks => {
        const updated = tasks.filter(item => item.id !== repeat?.removed_id)
          .map(item => item.id === data.id ? data : item);
        return repeat?.next ? [...updated, repeat.next] : updated;
      });
      if (repeat?.kept_next) this.feedback.set('The next occurrence was kept because it was already edited or completed.');
    }, 'Could not change the task status. Try again.');
  }

  protected async remove(task: Task): Promise<void> {
    if (this.busy()) return;

    const confirmed = await this.confirmation.ask({
      title: 'Delete task?',
      message: task.steps.length
        ? `“${task.title}” and all its steps will be permanently deleted.`
        : `“${task.title}” will be permanently deleted.`,
      confirmLabel: 'Delete task',
    });
    if (!confirmed || this.destroyRef.destroyed) return;

    this.run(this.service.delete(task.id), () => {
      this.tasks.update(tasks => tasks.filter(item => item.id !== task.id));
      if (this.editingId() === task.id) this.cancelEdit();
    }, 'Could not delete the task. Try again.');
  }

  protected addStep(task: Task, input: HTMLInputElement): void {
    const title = input.value.trim();
    if (!title) return;

    this.run(this.service.addStep(task.id, title), ({ data }) => {
      this.replace({ ...task, steps: [...task.steps, data] });
      input.value = '';
    }, 'Could not add the step. Try again.');
  }

  protected toggleStep(task: Task, step: TaskStep): void {
    this.run(this.service.updateStep(task.id, step.id, !step.completed), ({ data }) => {
      this.replace({ ...task, steps: task.steps.map(item => item.id === step.id ? data : item) });
    }, 'Could not change the step status. Try again.');
  }

  private replace(task: Task): void {
    this.tasks.update(tasks => tasks.map(item => item.id === task.id ? task : item));
  }

  // Serialize changes and update the list only after the API confirms them.
  private run<T>(request: Observable<T>, onSuccess: (result: T) => void, errorMessage: string): void {
    if (this.busy() || !this.signedIn()) return;

    this.error.set('');
    this.feedback.set('');
    this.busy.set(true);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: result => {
        if (this.signedIn()) onSuccess(result);
      },
      error: () => {
        if (this.signedIn()) this.error.set(errorMessage);
      },
    });
  }
}
