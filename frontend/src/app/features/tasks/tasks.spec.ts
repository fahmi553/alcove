import { formatDate } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Session } from '../../core/auth/session';
import { NoteService } from '../../core/services/note-service';
import { TaskService } from '../../core/services/task-service';
import type { Task } from '../../model/task.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Tasks } from './tasks';

describe('Personal tasks', () => {
  const listNotes = vi.fn();

  beforeEach(() => {
    // jsdom has no media query API for PrimeNG's overlays.
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));
    listNotes.mockReset().mockReturnValue(of({ data: [], meta: { current_page: 1, last_page: 1 } }));
    TestBed.configureTestingModule({ providers: [{ provide: NoteService, useValue: { list: listNotes } }] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('collapses recent completions and loads older tasks a page at a time', async () => {
    const recent: Task = {
      id: 1, title: 'Recent task', completed: true, in_progress: false, completed_at: '2026-12-16T10:00:00Z',
      priority: 'medium', due_date: null, repeat_mode: null, source_note_id: null, steps: [],
    };
    const completedHistory = vi.fn((page: number) => of({
      data: [{ ...recent, id: page + 1, title: `Older task ${page}`, completed_at: '2026-12-08T10:00:00Z' }],
      meta: { current_page: page, last_page: 2, per_page: 20, total: 21 },
    }));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { list: () => of({ data: [recent] }), completedHistory } },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const click = (label: string) => Array.from(page.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === label)!.click();
    const recentSection = page.querySelector('[aria-labelledby="completed-tasks"]');
    expect(recentSection?.querySelector('details')?.open).toBe(false);
    expect(recentSection?.textContent).toContain('Last 7 days (1)');
    expect(completedHistory).not.toHaveBeenCalled();

    click('Completed history');
    await fixture.whenStable();
    expect(completedHistory).toHaveBeenCalledWith(1);
    expect(page.textContent).toContain('Older task 1');
    click('Next');
    await fixture.whenStable();
    expect(completedHistory).toHaveBeenLastCalledWith(2);
    expect(page.textContent).toContain('Older task 2');
    expect(page.textContent).not.toContain('Older task 1');
    click('Back to tasks');
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="completed-tasks"]')).not.toBeNull();
  });

  it('sorts by due date by default and can switch to priority', async () => {
    const task: Task = {
      id: 1, title: 'Undated high', completed: false, in_progress: false, due_date: null,
      source_note_id: null, priority: 'high', repeat_mode: null, steps: [],
    };
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { list: () => of({ data: [
          task,
          { ...task, id: 2, title: 'Dated low', priority: 'low', due_date: '2026-12-21' },
          { ...task, id: 3, title: 'Dated high', due_date: '2026-12-21' },
        ] }) } },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const titles = () => Array.from(page.querySelectorAll('[aria-labelledby="open-tasks"] button[aria-haspopup="dialog"]'))
      .map(button => button.textContent?.trim());
    expect(titles()).toEqual(['Dated high', 'Dated low', 'Undated high']);

    page.querySelector<HTMLElement>('#task-sort')!.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
      .find(option => option.textContent?.trim() === 'Priority')!.click();
    await fixture.whenStable();
    expect(titles()).toEqual(['Dated high', 'Undated high', 'Dated low']);
  });

  it('opens creation with Add task and saves a custom weekday schedule', async () => {
    const task: Task = {
      id: 1, title: 'Renew passport', completed: false, in_progress: false, due_date: '2026-12-21',
      source_note_id: null, priority: 'medium', repeat_mode: null,
      repeat_rule: { kind: 'weekdays', weekdays: [1, 3, 5] }, steps: [],
    };
    const create = vi.fn(() => of({ data: task }));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [provideRouter([]), { provide: TaskService, useValue: { list: () => of({ data: [] }), create } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Add task')!.click();
    await fixture.whenStable();

    const title = page.querySelector<HTMLInputElement>('#rename-task')!;
    expect(title.value).toBe('');
    expect(title.required).toBe(true);
    expect(page.querySelector('label[for="rename-task"]')?.textContent).toContain('*');
    expect(create).not.toHaveBeenCalled();
    title.value = task.title;
    title.dispatchEvent(new Event('input'));
    const date = page.querySelector<HTMLInputElement>('#task-due-date')!;
    date.value = task.due_date!;
    date.dispatchEvent(new Event('input'));
    Array.from(page.querySelectorAll('summary')).find(summary => summary.textContent?.trim() === 'Repeat')!.click();
    const choose = async (id: string, label: string) => {
      page.querySelector<HTMLElement>(id)!.click();
      await fixture.whenStable();
      Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
        .find(option => option.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    };
    expect(page.querySelector('#task-repeat-kind')).toBeNull();
    await choose('#task-repeat', 'Custom');
    await choose('#task-repeat-kind', 'On selected weekdays');
    const days = Array.from(page.querySelectorAll<HTMLButtonElement>('[aria-label="Repeat weekdays"] button'));
    for (const label of ['Mon', 'Wed', 'Fri']) {
      days.find(button => button.textContent?.trim() === label)!.click();
    }
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Create task')!.click();
    await fixture.whenStable();
    expect(create).toHaveBeenCalledWith(task.title, undefined, {
      due_date: task.due_date, priority: 'medium', repeat_mode: null, repeat_rule: task.repeat_rule,
    });
    expect(page.querySelector('[aria-labelledby="open-tasks"] time')?.getAttribute('datetime')).toBe(task.due_date);
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain('Repeats Mon, Wed, Fri');
  });

  it('shows in-progress status in the list and confirms completion from the row menu', async () => {
    let task: Task = {
      id: 1, title: 'Renew passport', completed: false, in_progress: false, due_date: null,
      source_note_id: null, priority: 'medium', repeat_mode: null,
      steps: [{ id: 5, title: 'Take a photo', completed: false }],
    };
    const update = vi.fn((_id: number, changes: Partial<Task>) => {
      task = { ...task, ...changes };
      return of({ data: task });
    });
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [provideRouter([]), { provide: TaskService, useValue: { list: () => of({ data: [task] }), update } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const openList = () => page.querySelector('[aria-labelledby="open-tasks"]');
    const move = async (label: string) => {
      page.querySelector<HTMLButtonElement>('[aria-label="Actions for Renew passport"]')!.click();
      await fixture.whenStable();
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"] a'))
        .find(item => item.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    };

    expect(openList()?.textContent).toContain(task.title);
    await move('Mark in progress');
    expect(update).toHaveBeenCalledWith(1, { completed: false, in_progress: true });
    expect(openList()?.textContent).toContain('In progress');

    await move('Complete task');
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.title).toBe('Complete this task?');
    expect(update).toHaveBeenCalledTimes(1);
    confirmation.respond(true);
    await Promise.resolve();
    await fixture.whenStable();
    expect(update).toHaveBeenLastCalledWith(1, { completed: true, in_progress: false });
    expect(page.querySelector('[aria-labelledby="completed-tasks"]')?.textContent).toContain(task.title);
  });

  it('adds and completes a step while leaving the parent task open', async () => {
    const task: Task = {
      id: 1, title: 'Renew passport', completed: false, in_progress: false, due_date: null,
      source_note_id: null, priority: 'medium', repeat_mode: null, steps: [],
    };
    const step = { id: 5, title: 'Take a photo', completed: false };
    const addStep = vi.fn(() => of({ data: step }));
    const updateStep = vi.fn(() => of({ data: { ...step, completed: true } }));
    const update = vi.fn();
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { list: () => of({ data: [task] }), addStep, updateStep, update } },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('[aria-label="Open Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('#task-details-form')).toBeNull();
    expect(page.querySelector('#step-title-1')).toBeNull();
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Edit task')!.click();
    await fixture.whenStable();
    const input = page.querySelector<HTMLInputElement>('#step-title-1')!;
    input.value = step.title;
    input.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(addStep).toHaveBeenCalledWith(1, step.title);
    expect(page.querySelector('[aria-labelledby="task-steps-title"]')?.textContent).toContain('0 of 1 done');
    expect(page.querySelector('[aria-label="Complete step Take a photo"]')).toBeNull();
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Cancel')!.click();
    await fixture.whenStable();

    page.querySelector<HTMLButtonElement>('[aria-label="Complete step Take a photo"]')!.click();
    await fixture.whenStable();
    expect(updateStep).toHaveBeenCalledWith(1, 5, true);
    expect(page.querySelector('[aria-labelledby="task-steps-title"]')?.textContent).toContain('1 of 1 done');
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain(task.title);
    expect(update).not.toHaveBeenCalled();
  });

  it('confirms before completing a repeating task with an open step', async () => {
    const task: Task = {
      id: 1, title: 'Take out the bins', completed: false, in_progress: false, due_date: '2026-12-21',
      source_note_id: null, priority: 'medium', repeat_mode: 'weekly_fixed',
      steps: [{ id: 5, title: 'Check recycling', completed: false }],
    };
    const update = vi.fn(() => of({ data: { ...task, completed: true } }));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { list: () => of({ data: [task] }), update } },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const confirmation = TestBed.inject(Confirmation);
    const complete = () => page.querySelector<HTMLButtonElement>('[aria-label="Complete Take out the bins"]')!.click();

    complete();
    expect(confirmation.request()?.message).toContain('1 step is still open.');
    expect(confirmation.request()?.message).toContain('next occurrence');
    confirmation.respond(false);
    await Promise.resolve();
    expect(update).not.toHaveBeenCalled();

    complete();
    confirmation.respond(true);
    await Promise.resolve();
    await fixture.whenStable();
    expect(update).toHaveBeenCalledOnce();
    const completed = page.querySelector('[aria-labelledby="completed-tasks"]');
    expect(completed?.textContent).toContain('0 of 1 done');
  });

  it('adds the next occurrence on completion and removes it on reopen', async () => {
    const task: Task = {
      id: 1, title: 'Take out the bins', completed: false, in_progress: false, due_date: '2026-12-21',
      source_note_id: null, priority: 'medium', repeat_mode: 'weekly_fixed', steps: [],
    };
    const next = { ...task, id: 2, due_date: '2026-12-28' };
    const update = vi.fn((_id: number, changes: { completed: boolean; completed_on?: string }) => of(changes.completed
      ? { data: { ...task, completed: true }, repeat: { next } }
      : { data: task, repeat: { removed_id: next.id } }));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { list: () => of({ data: [task] }), update } },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    page.querySelector<HTMLButtonElement>('[aria-label="Complete Take out the bins"]')!.click();
    await fixture.whenStable();
    expect(update).toHaveBeenCalledWith(1, {
      completed: true,
      completed_on: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
    });
    expect(page.querySelector('[aria-labelledby="open-tasks"] time')?.getAttribute('datetime')).toBe(next.due_date);
    expect(page.querySelector('[aria-labelledby="completed-tasks"] time')?.getAttribute('datetime')).toBe(task.due_date);

    page.querySelector<HTMLButtonElement>('[aria-label="Reopen Take out the bins"]')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('[aria-labelledby="open-tasks"] time')).toHaveLength(1);
    expect(page.querySelector('[aria-labelledby="open-tasks"] time')?.getAttribute('datetime')).toBe(task.due_date);
    expect(page.querySelector('[aria-labelledby="completed-tasks"] time')).toBeNull();
  });

  it('links and clears a source note while editing an existing task', async () => {
    let task: Task = { id: 1, title: 'Renew passport', completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], due_date: null, source_note_id: null };
    const update = vi.fn((_id: number, changes: Partial<Task>) => {
      task = { ...task, ...changes, source_note_title: changes.source_note_id ? 'Trip plans' : null };
      return of({ data: task });
    });
    listNotes.mockReturnValue(of({
      data: [{ id: 7, title: 'Trip plans' }], meta: { current_page: 1, last_page: 1 },
    }));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [provideRouter([]), { provide: TaskService, useValue: { list: () => of({ data: [task] }), update } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const button = (label: string) => Array.from(page.querySelectorAll('button'))
      .find(item => item.textContent?.trim() === label)!;
    const openSourcePicker = async () => {
      Array.from(page.querySelectorAll('summary')).find(item => item.textContent?.includes('Source note'))!.click();
      await vi.waitFor(() => expect(page.querySelector('#task-note-search')).not.toBeNull());
      await fixture.whenStable();
    };

    page.querySelector<HTMLButtonElement>('[aria-label="Open Renew passport"]')!.click();
    await fixture.whenStable();
    button('Edit task').click();
    await fixture.whenStable();
    await openSourcePicker();
    await vi.waitFor(() => expect(listNotes).toHaveBeenCalledWith(1, '', null));
    await fixture.whenStable();
    button('Trip plans').click();
    expect(update).not.toHaveBeenCalled();
    button('Save').click();
    await fixture.whenStable();
    expect(update).toHaveBeenCalledWith(1, { title: task.title, due_date: null, source_note_id: 7 });
    expect(page.querySelector('a[href*="?note=7"]')).not.toBeNull();

    button('Edit task').click();
    await fixture.whenStable();
    await openSourcePicker();
    button('Clear link').click();
    button('Save').click();
    await fixture.whenStable();
    expect(update).toHaveBeenLastCalledWith(1, { title: task.title, due_date: null, source_note_id: null });
    expect(page.querySelector('a[href*="?note=7"]')).toBeNull();
  });

  it('shows overdue tasks first in Today and sorts future open tasks in Upcoming', async () => {
    const localDate = (offset: number) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return formatDate(date, 'yyyy-MM-dd', 'en-US');
    };
    const tasks: Task[] = [
      { id: 1, title: 'Later task', due_date: localDate(3), completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: 7 },
      { id: 2, title: 'Overdue task', due_date: localDate(-1), completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: null },
      { id: 3, title: 'Due today task', due_date: localDate(0), completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: null },
      { id: 4, title: 'Tomorrow task', due_date: localDate(1), completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: null },
      { id: 5, title: 'Undated task', due_date: null, completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: null },
      { id: 6, title: 'Finished task', due_date: localDate(-1), completed: true, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], source_note_id: null },
    ];
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [provideRouter([]), { provide: TaskService, useValue: { list: () => of({ data: tasks }) } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const select = async (label: string) => {
      const buttons = Array.from(page.querySelectorAll<HTMLButtonElement>('[aria-label="Task views"] button'));
      buttons.find(button => button.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    };
    const sections = () => Array.from(page.querySelectorAll('section[aria-labelledby] h3')).map(heading => heading.textContent);

    expect(sections()).toEqual(['Open', 'Completed']);
    expect(page.textContent).toContain('Undated task');
    expect(page.textContent).toContain('Finished task');
    expect(page.querySelector('a[href*="?note=7"]')?.textContent).toContain('Open source note');
    await select('Today');
    expect(sections()).toEqual(['Overdue', 'Due today']);
    expect(page.querySelector('[aria-labelledby="overdue-tasks"]')?.textContent).toContain('Overdue task');
    expect(page.querySelector('[aria-labelledby="today-tasks"]')?.textContent).toContain('Due today task');
    expect(page.textContent).not.toContain('Finished task');
    await select('Upcoming');
    const futureRows = Array.from(page.querySelectorAll('[aria-labelledby="upcoming-tasks"] li'));
    expect(futureRows).toHaveLength(2);
    expect(futureRows[0].textContent).toContain('Tomorrow task');
    expect(futureRows[1].textContent).toContain('Later task');
    expect(page.textContent).not.toContain('Undated task');
  });

  it('adds, schedules, completes, reopens, and deletes a task', async () => {
    let entry: Task = { id: 1, title: 'Renew passport', completed: false, in_progress: false, priority: 'medium', repeat_mode: null, steps: [], due_date: null, source_note_id: null };
    const create = vi.fn(() => of({ data: entry }));
    const update = vi.fn((_id: number, changes: Partial<Task>) => {
      entry = { ...entry, ...changes };
      return of({ data: entry });
    });
    const deleteTask = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [Tasks],
      providers: [
        provideRouter([]),
        {
          provide: TaskService,
          useValue: { list: () => of({ data: [] }), create, update, delete: deleteTask },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Tasks);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Add task')!.click();
    await fixture.whenStable();
    const title = page.querySelector<HTMLInputElement>('#rename-task')!;
    title.value = entry.title;
    title.dispatchEvent(new Event('input'));
    title.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(create).toHaveBeenCalledWith(entry.title, undefined, {
      due_date: null, priority: 'medium', repeat_mode: null,
    });
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain(entry.title);
    expect(page.textContent).toContain('Medium priority');

    page.querySelector<HTMLButtonElement>('[aria-label="Open Renew passport"]')!.click();
    await fixture.whenStable();
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Edit task')!.click();
    await fixture.whenStable();
    const dateInput = page.querySelector<HTMLInputElement>('#task-due-date')!;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dueDate = formatDate(yesterday, 'yyyy-MM-dd', 'en-US');
    dateInput.value = dueDate;
    dateInput.dispatchEvent(new Event('input'));
    const priority = page.querySelector<HTMLElement>('#task-priority')!;
    expect(priority.textContent?.trim()).toBe('Medium');
    priority.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
      .find(option => option.textContent?.trim() === 'High')!.click();
    dateInput.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(update).toHaveBeenCalledWith(1, { title: entry.title, due_date: dueDate, priority: 'high' });
    expect(page.textContent).toContain('High priority');
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain('Overdue');

    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Close')!.click();
    await fixture.whenStable();
    page.querySelector<HTMLButtonElement>('[aria-label="Complete Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="completed-tasks"]')?.textContent).toContain(entry.title);
    expect(page.querySelector('[aria-labelledby="completed-tasks"] time')?.getAttribute('datetime')).toBe(dueDate);
    expect(page.textContent).not.toContain('Overdue');
    page.querySelector<HTMLButtonElement>('[aria-label="Reopen Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain(entry.title);

    page.querySelector<HTMLButtonElement>('[aria-label="Actions for Renew passport"]')!.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"] a'))
      .find(item => item.textContent?.trim() === 'Delete task')!.click();
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.title).toBe('Delete task?');
    expect(deleteTask).not.toHaveBeenCalled();
    confirmation.respond(true);
    await vi.waitFor(() => expect(page.textContent).not.toContain(entry.title));
    expect(deleteTask).toHaveBeenCalledWith(entry.id);
  });
});
