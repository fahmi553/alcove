import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Editor } from '@tiptap/core';
import { of, Subject } from 'rxjs';
import { Session } from '../../core/auth/session';
import { UnsavedChanges } from '../../core/guards/unsaved-changes';
import { NoteService } from '../../core/services/note-service';
import { TaskService } from '../../core/services/task-service';
import type { Note } from '../../model/note.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { Notes } from './notes';

describe('Notes editor', () => {
  const createTask = vi.fn();

  beforeEach(() => {
    createTask.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: TaskService, useValue: { create: createTask } }],
    });
  });

  it('reviews selected text before creating a task linked to the note', async () => {
    const note: Note = {
      id: 7, title: 'Trip plans', body: 'Renew passport before Friday',
      tags: [], pinned: false, updated_at: '2026-12-16T00:00:00Z',
    };
    createTask.mockReturnValue(of({ data: { id: 3, source_note_id: 7 } }));
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [
        provideRouter([]),
        {
          provide: NoteService,
          useValue: {
            list: () => of({ data: [note], meta: { current_page: 1, last_page: 1 } }),
            open: () => of({ data: note }),
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('.note-option')!.click();
    await fixture.whenStable();

    const surface = page.querySelector<HTMLElement & { editor: Editor }>('.alcove-markdown')!;
    surface.editor.commands.setTextSelection({ from: 1, to: 15 });
    await fixture.whenStable();
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Create task')!.click();
    await fixture.whenStable();

    const title = page.querySelector<HTMLInputElement>('#note-task-title')!;
    expect(title.value).toBe('Renew passport');
    expect(createTask).not.toHaveBeenCalled();
    title.value = 'Renew my passport';
    title.dispatchEvent(new Event('input'));
    Array.from(page.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Create')!.click();
    await fixture.whenStable();

    expect(createTask).toHaveBeenCalledWith('Renew my passport', 7);
    expect(surface.textContent).toBe(note.body);
    expect(page.textContent).not.toContain('Unsaved changes');
  });

  it('pins and moves a note to Trash from its row without opening the editor', async () => {
    const note: Note = {
      id: 7, title: 'Trip plans', body: '', tags: [], updated_at: '2026-12-16T00:00:00Z', pinned: false,
    };
    let notes = [note];
    const setPinned = vi.fn((_id: number, pinned: boolean) => {
      note.pinned = pinned;
      return of({ data: note });
    });
    const moveToTrash = vi.fn(() => {
      notes = [];
      return of(undefined);
    });
    const open = vi.fn();
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [
        provideRouter([]),
        {
          provide: NoteService,
          useValue: {
            list: () => of({ data: notes, meta: { current_page: 1, last_page: 1 } }),
            setPinned, moveToTrash, open,
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    const openMenu = async () => {
      page.querySelector<HTMLButtonElement>('[aria-label="Actions for Trip plans"]')!.click();
      await fixture.whenStable();
    };
    const menuItem = (label: string) => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"] a'))
      .find(item => item.textContent?.trim() === label);

    await openMenu();
    menuItem('Pin to top')!.click();
    await fixture.whenStable();
    expect(setPinned).toHaveBeenCalledWith(7, true);
    expect(page.querySelector('.note-option')?.textContent).toContain('Pinned');

    await openMenu();
    expect(menuItem('Unpin')).toBeDefined();
    menuItem('Move to Trash')!.click();
    await fixture.whenStable();
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.title).toBe('Move note to Trash?');
    expect(moveToTrash).not.toHaveBeenCalled();
    confirmation.respond(true);
    await fixture.whenStable();
    expect(moveToTrash).toHaveBeenCalledWith(7);
    expect(open).not.toHaveBeenCalled();
    expect(page.querySelector('#note-title')).toBeNull();
  });

  it('opens saved Markdown as formatted text and saves inline edits as Markdown', async () => {
    const note: Note = {
      id: 7, title: 'Trip plans', body: '## Packing\n\n- **Passport**\n- *Tickets*',
      tags: [], updated_at: '2026-12-16T00:00:00Z', pinned: false,
    };
    const save = vi.fn((_id: number, draft: { body: string }) => of({ data: { ...note, body: draft.body } }));
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [
        provideRouter([]),
        {
          provide: NoteService,
          useValue: {
            list: () => of({ data: [note], meta: { current_page: 1, last_page: 1 } }),
            open: () => of({ data: note }),
            save,
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('.note-option')!.click();
    await fixture.whenStable();

    const surface = page.querySelector<HTMLElement & { editor: Editor }>('.alcove-markdown')!;
    expect(surface.querySelector('h2')?.textContent).toBe('Packing');
    expect(surface.querySelector('li strong')?.textContent).toBe('Passport');
    expect(surface.querySelector('li em')?.textContent).toBe('Tickets');
    expect(page.textContent).not.toContain('Unsaved changes');

    const editor = surface.editor;
    editor.commands.setContent('<p>##</p>', { emitUpdate: false });
    editor.commands.setTextSelection(3);
    editor.view.someProp('handleTextInput', handler =>
      handler(editor.view, 3, 3, ' ', () => editor.state.tr.insertText(' ')));
    editor.commands.insertContent('Itinerary');
    await fixture.whenStable();
    expect(surface.querySelector('h2')?.textContent).toBe('Itinerary');
    expect(page.textContent).toContain('Unsaved changes');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
    await fixture.whenStable();
    expect(save).toHaveBeenCalledWith(7, { title: 'Trip plans', body: '## Itinerary', tags: [] });
    expect(page.textContent).not.toContain('Unsaved changes');
  });

  it('confirms workspace tag deletion from the list without opening a note', async () => {
    const travel = { id: 7, name: 'Travel', notes_count: 3 };
    let tags = [travel];
    const list = () => of({ data: [], meta: { current_page: 1, last_page: 1 }, tags });
    const deleteTag = vi.fn(() => {
      tags = [];
      return of(undefined);
    });
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [provideRouter([]), { provide: NoteService, useValue: { list, deleteTag } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('#note-title')).toBeNull();

    const manage = Array.from(page.querySelectorAll('summary'))
      .find(summary => summary.textContent?.trim() === 'Manage tags')!;
    manage.click();
    const remove = page.querySelector<HTMLButtonElement>('[aria-label="Delete tag Travel"]')!;
    remove.click();
    await fixture.whenStable();
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.message).toContain('3 notes');
    expect(deleteTag).not.toHaveBeenCalled();

    confirmation.respond(false);
    await fixture.whenStable();
    expect(deleteTag).not.toHaveBeenCalled();

    remove.click();
    await fixture.whenStable();
    expect(confirmation.request()?.confirmLabel).toBe('Delete tag');
    confirmation.respond(true);
    await Promise.resolve();
    await fixture.whenStable();
    expect(deleteTag).toHaveBeenCalledWith(7);
    expect(page.querySelector('[aria-label="Delete tag Travel"]')).toBeNull();
  });

  it('attaches an existing workspace tag to a new note without typing it', async () => {
    const travel = { id: 7, name: 'Travel' };
    const list = () => of({ data: [], meta: { current_page: 1, last_page: 1 }, tags: [travel] });
    const save = vi.fn(() => of({
      data: { id: 1, title: 'Trip ideas', body: '', tags: [travel], pinned: false, updated_at: '' },
    }));
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [provideRouter([]), { provide: NoteService, useValue: { list, save } }],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    page.querySelector<HTMLElement>('summary')!.click();
    await fixture.whenStable();
    page.querySelector<HTMLButtonElement>('[aria-label="Available tags"] button')!.click();
    const title = page.querySelector<HTMLInputElement>('#note-title')!;
    title.value = 'Trip ideas';
    title.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(page.querySelector('[aria-label="Remove tag Travel"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Available tags"]')).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
    expect(save).toHaveBeenCalledWith(null, { title: 'Trip ideas', body: '', tags: ['Travel'] });
  });

  it('keeps the leave warning after a failed save and clears it after Ctrl+S succeeds', async () => {
    let result = new Subject<{ data: Note }>();
    const save = vi.fn(() => result);
    TestBed.configureTestingModule({
      imports: [Notes],
      providers: [
        provideRouter([]),
        {
          provide: NoteService,
          useValue: { save, list: () => of({ data: [], meta: { current_page: 1, last_page: 1 } }) },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const fixture = TestBed.createComponent(Notes);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    const title = page.querySelector<HTMLInputElement>('#note-title')!;
    title.value = 'Trip ideas';
    title.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const changes = TestBed.inject(UnsavedChanges);
    const confirmation = TestBed.inject(Confirmation);
    const leaving = changes.confirmDiscard();
    expect(confirmation.request()?.title).toBe('Discard unsaved changes?');
    confirmation.respond(false);
    await expect(leaving).resolves.toBe(false);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);

    const shortcut = () => new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
    const first = shortcut();
    window.dispatchEvent(first);
    expect(first.defaultPrevented).toBe(true);
    expect(save).toHaveBeenCalledWith(null, { title: 'Trip ideas', body: '', tags: [] });
    result.error(new Error('Save failed'));
    const leavingAfterFailure = changes.confirmDiscard();
    expect(confirmation.request()?.confirmLabel).toBe('Discard changes');
    confirmation.respond(false);
    await expect(leavingAfterFailure).resolves.toBe(false);

    result = new Subject<{ data: Note }>();
    window.dispatchEvent(shortcut());
    result.next({ data: { id: 1, title: 'Trip ideas', body: '', tags: [], pinned: false, updated_at: '2026-12-15T00:00:00Z' } });
    result.complete();
    await fixture.whenStable();
    expect(changes.confirmDiscard()).toBe(true);
    const afterSave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterSave);
    expect(afterSave.defaultPrevented).toBe(false);
  });
});
