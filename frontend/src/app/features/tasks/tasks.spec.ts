import { formatDate } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Session } from '../../core/auth/session';
import { TaskService } from '../../core/services/task-service';
import type { Task } from '../../model/task.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Tasks } from './tasks';

describe('Personal tasks', () => {
  it('adds, schedules, completes, reopens, and deletes a task', async () => {
    let entry: Task = { id: 1, title: 'Renew passport', completed: false, due_date: null };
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

    const title = page.querySelector<HTMLInputElement>('#new-task')!;
    title.value = entry.title;
    title.dispatchEvent(new Event('input'));
    title.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(create).toHaveBeenCalledWith(entry.title);
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain(entry.title);

    page.querySelector<HTMLButtonElement>('[aria-label="Edit Renew passport"]')!.click();
    await fixture.whenStable();
    const dateInput = page.querySelector<HTMLInputElement>('#task-due-date')!;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dueDate = formatDate(yesterday, 'yyyy-MM-dd', 'en-US');
    dateInput.value = dueDate;
    dateInput.dispatchEvent(new Event('input'));
    dateInput.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(update).toHaveBeenCalledWith(1, { title: entry.title, due_date: dueDate });
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain('Overdue');

    page.querySelector<HTMLButtonElement>('[aria-label="Complete Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="completed-tasks"]')?.textContent).toContain(entry.title);
    expect(page.querySelector('[aria-labelledby="completed-tasks"] time')?.getAttribute('datetime')).toBe(dueDate);
    expect(page.textContent).not.toContain('Overdue');
    page.querySelector<HTMLButtonElement>('[aria-label="Reopen Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="open-tasks"]')?.textContent).toContain(entry.title);

    page.querySelector<HTMLButtonElement>('[aria-label="Delete Renew passport"]')!.click();
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.title).toBe('Delete task?');
    expect(deleteTask).not.toHaveBeenCalled();
    confirmation.respond(true);
    await vi.waitFor(() => expect(page.textContent).not.toContain(entry.title));
    expect(deleteTask).toHaveBeenCalledWith(entry.id);
  });
});
