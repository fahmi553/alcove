import { DatePipe, formatDate, NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { defer, finalize, map, repeat, timer, type Observable } from 'rxjs';
import { Session } from '../../core/auth/session';
import { TaskService } from '../../core/services/task-service';
import type { Task } from '../../model/task.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';

@Component({
  selector: 'app-tasks',
  imports: [RouterLink, ReactiveFormsModule, NgTemplateOutlet, DatePipe, ButtonModule, InputTextModule],
  templateUrl: './tasks.html',
})
export class Tasks {
  private readonly service = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmation = inject(Confirmation);
  private readonly tasks = signal<Task[]>([]);
  protected readonly signedIn = inject(Session).signedIn;
  protected readonly openTasks = computed(() => this.tasks().filter(task => !task.completed));
  protected readonly completedTasks = computed(() => this.tasks().filter(task => task.completed));
  protected readonly newTitle = new FormControl('', { nonNullable: true });
  protected readonly editTitle = new FormControl('', { nonNullable: true });
  protected readonly editDueDate = new FormControl('', { nonNullable: true });
  protected readonly editingId = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal('');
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
      .filter((task): task is Task & { due_date: string } => task.due_date !== null && task.due_date > today)
      .sort((first, second) => first.due_date.localeCompare(second.due_date));
  });

  constructor() {
    effect(() => {
      if (this.signedIn()) {
        untracked(() => this.load());
      } else {
        this.tasks.set([]);
        this.loaded.set(false);
        this.view.set('All');
        this.error.set('');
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
    this.editTitle.setValue(task.title);
    this.editDueDate.setValue(task.due_date ?? '');
    this.editingId.set(task.id);
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.editTitle.reset();
    this.editDueDate.reset();
  }

  protected saveEdit(id: number): void {
    const title = this.editTitle.value.trim();
    if (!title) return;

    this.run(this.service.update(id, { title, due_date: this.editDueDate.value || null }), ({ data }) => {
      this.replace(data);
      this.cancelEdit();
    }, 'Could not save the task. Try again.');
  }

  protected toggle(task: Task): void {
    this.run(this.service.update(task.id, { completed: !task.completed }), ({ data }) => {
      this.replace(data);
    }, 'Could not change the task status. Try again.');
  }

  protected async remove(task: Task): Promise<void> {
    if (this.busy()) return;

    const confirmed = await this.confirmation.ask({
      title: 'Delete task?',
      message: `“${task.title}” will be permanently deleted.`,
      confirmLabel: 'Delete task',
    });
    if (!confirmed || this.destroyRef.destroyed) return;

    this.run(this.service.delete(task.id), () => {
      this.tasks.update(tasks => tasks.filter(item => item.id !== task.id));
      if (this.editingId() === task.id) this.cancelEdit();
    }, 'Could not delete the task. Try again.');
  }

  private replace(task: Task): void {
    this.tasks.update(tasks => tasks.map(item => item.id === task.id ? task : item));
  }

  // Serialize changes and update the list only after the API confirms them.
  private run<T>(request: Observable<T>, onSuccess: (result: T) => void, errorMessage: string): void {
    if (this.busy() || !this.signedIn()) return;

    this.error.set('');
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
