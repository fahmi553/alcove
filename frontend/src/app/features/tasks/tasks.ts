import { DatePipe, formatDate, NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, untracked, viewChild } from '@angular/core';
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
import { taskPriorities, type Task, type TaskHistoryPage, type TaskPriority, type TaskRepeat, type TaskRepeatRule, type TaskStatus, type TaskStep } from '../../model/task.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Dropdown } from '../../shared/dropdown/dropdown';

type TaskSort = 'date' | 'priority';

const statusActions = [
  { status: 'todo', label: 'Move to To do' },
  { status: 'in-progress', label: 'Mark in progress' },
  { status: 'done', label: 'Complete task' },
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
  private readonly injector = inject(Injector);
  private readonly taskTitleInput = viewChild<ElementRef<HTMLInputElement>>('taskTitleInput');
  private readonly editTaskButton = viewChild<ElementRef<HTMLButtonElement>>('editTaskButton');
  private readonly tasks = signal<Task[]>([]);
  protected readonly viewingHistory = signal(false);
  protected readonly history = signal<TaskHistoryPage | null>(null);
  protected readonly historyLoading = signal(false);
  protected readonly historyError = signal('');
  private historyRequest?: Subscription;
  private readonly taskRows = computed(() => [...this.tasks(), ...(this.history()?.data ?? [])]);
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
  protected readonly completedTasks = computed(() => this.tasks().filter(task => task.completed)
    .sort((first, second) => (second.completed_at ?? '').localeCompare(first.completed_at ?? '') || second.id - first.id));
  protected readonly completedSteps = computed(() => new Map(
    this.taskRows().map(task => [task.id, task.steps.filter(step => step.completed).length]),
  ));
  protected readonly editTitle = new FormControl('', { nonNullable: true });
  protected readonly editDueDate = new FormControl('', { nonNullable: true });
  protected readonly priorities = taskPriorities.map(value => ({
    value,
    label: value.charAt(0).toUpperCase() + value.slice(1),
  }));
  protected readonly editPriority = new FormControl<TaskPriority>('medium', { nonNullable: true });
  protected readonly editRepeat = new FormControl<'' | 'daily' | 'weekly' | 'custom'>('', { nonNullable: true });
  protected readonly repeatOptions = [
    { label: 'Does not repeat', value: '' as const },
    { label: 'Daily', value: 'daily' as const },
    { label: 'Weekly', value: 'weekly' as const },
    { label: 'Custom', value: 'custom' as const },
  ];
  protected readonly repeatKind = new FormControl<TaskRepeatRule['kind']>('interval', { nonNullable: true });
  protected readonly repeatKinds = [
    { label: 'At a fixed interval', value: 'interval' as const },
    { label: 'On selected weekdays', value: 'weekdays' as const },
    { label: 'After completion', value: 'after_completion' as const },
  ];
  protected readonly repeatEvery = new FormControl<number | null>(1);
  protected readonly repeatUnit = new FormControl<'days' | 'weeks'>('days', { nonNullable: true });
  protected readonly repeatUnits = [
    { label: 'Days', value: 'days' as const },
    { label: 'Weeks', value: 'weeks' as const },
  ];
  protected readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly selectedWeekdays = signal<number[]>([]);
  protected readonly noteSearch = new FormControl('', { nonNullable: true });
  protected readonly selectedSource = signal<Pick<NoteSummary, 'id' | 'title'> | null>(null);
  protected readonly noteChoices = signal<NotePage | null>(null);
  protected readonly loadingNoteChoices = signal(false);
  protected readonly noteChoicesError = signal('');
  protected readonly selectedTaskId = signal<number | null>(null);
  protected readonly creating = signal(false);
  protected readonly editing = signal(false);
  protected readonly configuring = computed(() => this.creating() || this.editing());
  protected readonly detailsOpen = computed(() => this.creating() || this.selectedTaskId() !== null);
  protected readonly selectedTask = computed(() => this.taskRows().find(task => task.id === this.selectedTaskId()));
  protected readonly listActions = computed(() => new Map(this.taskRows().map(task => {
    const status = this.taskStatus(task);
    const moves = statusActions.filter(target => target.status !== status).map((target): MenuItem => ({
      label: target.label,
      command: () => this.moveTask(task, target.status),
    }));
    return [task.id, [
      ...moves,
      { separator: true },
      { label: 'Delete task', icon: 'pi pi-trash', command: () => this.remove(task) },
    ] satisfies MenuItem[]] as const;
  })));
  protected readonly busy = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal('');
  protected readonly feedback = signal('');
  protected readonly views = ['All', 'Today', 'Upcoming'] as const;
  protected readonly view = signal<(typeof this.views)[number]>('All');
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
        this.closeHistory();
        this.loaded.set(false);
        this.view.set('All');
        this.sortControl.reset();
        this.error.set('');
        this.feedback.set('');
        this.closeDetails();
      }
    });
  }

  protected load(): void {
    this.run(this.service.list(), ({ data }) => {
      this.tasks.set(data);
      this.loaded.set(true);
    }, 'Could not load tasks. Try again.');
  }

  protected openHistory(): void {
    this.viewingHistory.set(true);
    this.loadHistory(1);
  }

  protected closeHistory(): void {
    this.viewingHistory.set(false);
    this.historyRequest?.unsubscribe();
    this.history.set(null);
    this.historyError.set('');
  }

  // Fetch older tasks separately from the daily views.
  protected loadHistory(page: number): void {
    this.historyRequest?.unsubscribe();
    this.historyLoading.set(true);
    this.historyError.set('');
    this.historyRequest = this.service.completedHistory(page).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.historyLoading.set(false)),
    ).subscribe({
      next: history => {
        this.history.set(history);
        const ids = new Set(history.data.map(task => task.id));
        this.tasks.update(tasks => tasks.filter(task => !ids.has(task.id)));
      },
      error: () => this.historyError.set('Could not load completed history. Try again.'),
    });
  }

  protected openTask(task: Task): void {
    this.error.set('');
    this.selectedTaskId.set(task.id);
  }

  protected startEdit(task: Task): void {
    this.error.set('');
    this.editTitle.setValue(task.title);
    this.editDueDate.setValue(task.due_date ?? '');
    this.editPriority.setValue(task.priority);
    this.loadRepeat(task);
    this.selectedSource.set(task.source_note_id === null ? null : {
      id: task.source_note_id,
      title: task.source_note_title ?? 'Linked note',
    });
    this.noteSearch.reset();
    this.noteChoices.set(null);
    this.editing.set(true);
    afterNextRender(() => this.taskTitleInput()?.nativeElement.focus(), { injector: this.injector });
  }

  protected startCreate(): void {
    this.error.set('');
    this.editTitle.reset();
    this.noteSearch.reset();
    this.creating.set(true);
  }

  protected cancelEdit(): void {
    if (this.creating()) {
      this.closeDetails();
      return;
    }
    this.error.set('');
    this.editing.set(false);
    this.resetConfiguration();
    afterNextRender(() => this.editTaskButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected closeDetails(): void {
    this.creating.set(false);
    this.editing.set(false);
    this.selectedTaskId.set(null);
    this.resetConfiguration();
  }

  private resetConfiguration(): void {
    this.editTitle.reset();
    this.editDueDate.reset();
    this.editPriority.reset();
    this.editRepeat.reset();
    this.repeatKind.reset();
    this.repeatEvery.reset(1);
    this.repeatUnit.reset();
    this.selectedWeekdays.set([]);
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
    if (!this.configuring()) return;

    const title = this.editTitle.value.trim();
    if (!title) return;

    const task = this.selectedTask();
    const sourceNoteId = this.selectedSource()?.id ?? null;
    const repeatRule = this.draftRepeatRule();
    if (repeatRule === undefined) return;
    if (this.needsRepeatDate() && !this.editDueDate.value) {
      this.error.set('Set a due date for this repeat schedule.');
      return;
    }

    const keepLegacyCompletion = task?.repeat_mode === 'weekly_after_completion'
      && repeatRule?.kind === 'after_completion' && repeatRule.every === 1 && repeatRule.unit === 'weeks';
    const repeatMode = this.editRepeat.value === 'weekly' ? 'weekly_fixed' as const
      : keepLegacyCompletion ? 'weekly_after_completion' as const : null;
    const rule = keepLegacyCompletion ? null : repeatRule;
    const dueDate = this.editDueDate.value || null;
    if (this.creating()) {
      this.run(this.service.create(title, sourceNoteId ?? undefined, {
        due_date: dueDate,
        priority: this.editPriority.value,
        repeat_mode: repeatMode,
        ...(rule ? { repeat_rule: rule } : {}),
      }), ({ data }) => {
        this.tasks.update(tasks => [...tasks, data]);
        this.closeDetails();
      }, 'Could not add the task. Try again.');
      return;
    }
    if (!task) return;

    const changes = {
      title,
      due_date: dueDate,
      ...(task.priority !== this.editPriority.value ? { priority: this.editPriority.value } : {}),
      ...(task.repeat_mode !== repeatMode ? { repeat_mode: repeatMode } : {}),
      ...(JSON.stringify(task.repeat_rule ?? null) !== JSON.stringify(rule) ? { repeat_rule: rule } : {}),
      ...(task.source_note_id !== sourceNoteId ? { source_note_id: sourceNoteId } : {}),
    };
    this.run(this.service.update(task.id, changes), ({ data }) => {
      this.replace(data);
      this.cancelEdit();
    }, 'Could not save the task. Try again.');
  }

  protected needsRepeatDate(): boolean {
    const mode = this.editRepeat.value;
    return mode === 'weekly' || mode === 'daily' || (mode === 'custom' && this.repeatKind.value !== 'after_completion');
  }

  protected toggleWeekday(day: number): void {
    this.selectedWeekdays.update(days => days.includes(day) ? days.filter(item => item !== day) : [...days, day].sort());
  }

  protected repeatLabel(task: Task): string {
    const rule = task.repeat_rule;
    if (rule?.kind === 'weekdays') return `Repeats ${rule.weekdays.map(day => this.weekdays[day - 1]).join(', ')}`;
    if (rule?.kind === 'interval' && rule.every === 1 && rule.unit === 'days') return 'Repeats daily';
    if (rule) {
      const duration = rule.every === 1 ? rule.unit.slice(0, -1) : rule.unit;
      return rule.kind === 'interval'
        ? `Repeats every ${rule.every} ${duration}`
        : `Repeats ${rule.every} ${duration} after completion`;
    }
    return task.repeat_mode === 'weekly_fixed' ? 'Repeats weekly'
      : task.repeat_mode === 'weekly_after_completion' ? 'Repeats one week after completion' : '';
  }

  // Read existing weekly tasks into the same controls as new repeat rules.
  private loadRepeat(task: Task): void {
    const rule = task.repeat_rule;
    if (rule?.kind === 'interval' && rule.every === 1 && rule.unit === 'days') {
      this.editRepeat.setValue('daily');
    } else if (rule) {
      this.editRepeat.setValue('custom');
      this.repeatKind.setValue(rule.kind);
      if (rule.kind === 'weekdays') {
        this.selectedWeekdays.set(rule.weekdays);
      } else {
        this.repeatEvery.setValue(rule.every);
        this.repeatUnit.setValue(rule.unit);
      }
    } else if (task.repeat_mode === 'weekly_after_completion') {
      this.editRepeat.setValue('custom');
      this.repeatKind.setValue('after_completion');
      this.repeatEvery.setValue(1);
      this.repeatUnit.setValue('weeks');
    } else {
      this.editRepeat.setValue(task.repeat_mode === 'weekly_fixed' ? 'weekly' : '');
    }
  }

  private draftRepeatRule(): TaskRepeatRule | null | undefined {
    if (this.editRepeat.value === 'daily') return { kind: 'interval', every: 1, unit: 'days' };
    if (this.editRepeat.value !== 'custom') return null;

    const kind = this.repeatKind.value;
    if (kind === 'weekdays') {
      const weekdays = this.selectedWeekdays();
      if (weekdays.length) return { kind, weekdays };
      this.error.set('Select at least one weekday.');
      return undefined;
    }
    const every = this.repeatEvery.value;
    if (every !== null && Number.isSafeInteger(every) && every > 0) {
      return { kind, every, unit: this.repeatUnit.value };
    }
    this.error.set('Enter a whole repeat interval of at least 1.');
    return undefined;
  }

  protected toggle(task: Task): void {
    void this.moveTask(task, task.completed ? 'todo' : 'done');
  }

  private taskStatus(task: Task): TaskStatus {
    return task.completed ? 'done' : task.in_progress ? 'in-progress' : 'todo';
  }

  // The row button and status menu use the same completion rules.
  private async moveTask(task: Task, target: TaskStatus): Promise<void> {
    if (this.busy() || target === this.taskStatus(task)) return;

    const unfinished = task.steps.length - (this.completedSteps().get(task.id) ?? 0);
    const completed = target === 'done';
    const inProgress = target === 'in-progress';
    if (completed && unfinished > 0) {
      const count = unfinished === 1 ? '1 step is still open.' : `${unfinished} steps are still open.`;
      const confirmed = await this.confirmation.ask({
        title: 'Complete this task?',
        message: `${count} Completing the task leaves unfinished steps unchecked.`
          + (task.repeat_mode || task.repeat_rule ? ' If the next occurrence hasn’t been scheduled yet, completing this task schedules it.' : ''),
        confirmLabel: 'Complete task',
        destructive: false,
      });
      if (!confirmed || this.destroyRef.destroyed) return;
    }

    const changes = {
      completed,
      ...(inProgress !== task.in_progress ? { in_progress: inProgress } : {}),
      ...(completed && (task.repeat_mode || task.repeat_rule) ? { completed_on: this.today() } : {}),
    };
    this.run(this.service.update(task.id, changes), ({ data, repeat }) => {
      const wasInHistory = this.removeHistoryRow(task.id);
      this.tasks.update(tasks => {
        const updated = tasks.filter(item => item.id !== repeat?.removed_id)
          .map(item => item.id === data.id ? data : item);
        if (wasInHistory) updated.push(data);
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
      this.removeHistoryRow(task.id);
      if (this.selectedTaskId() === task.id) this.closeDetails();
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
    this.history.update(page => page && { ...page, data: page.data.map(item => item.id === task.id ? task : item) });
  }

  private removeHistoryRow(id: number): boolean {
    const history = this.history();
    if (!history?.data.some(task => task.id === id)) return false;

    const lastPage = Math.max(1, Math.ceil((history.meta.total - 1) / history.meta.per_page));
    this.history.set({ ...history, data: history.data.filter(task => task.id !== id) });
    this.loadHistory(Math.min(history.meta.current_page, lastPage));
    return true;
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
