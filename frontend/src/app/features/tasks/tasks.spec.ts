import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Session } from '../../core/auth/session';
import { TaskService } from '../../core/services/task-service';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Tasks } from './tasks';

describe('Personal tasks', () => {
  it('adds a task, moves it between sections, and requires confirmation to delete it', async () => {
    const entry = { id: 1, title: 'Renew passport', completed: false };
    const create = vi.fn(() => of({ data: entry }));
    const update = vi.fn((_id: number, changes: { completed: boolean }) =>
      of({ data: { ...entry, ...changes } }));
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

    page.querySelector<HTMLButtonElement>('[aria-label="Complete Renew passport"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[aria-labelledby="completed-tasks"]')?.textContent).toContain(entry.title);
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
