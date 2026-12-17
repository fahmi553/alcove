import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { finalize, Subscription } from 'rxjs';
import { Session } from '../../core/auth/session';
import { UnsavedChanges } from '../../core/guards/unsaved-changes';
import { NoteService } from '../../core/services/note-service';
import { TaskService } from '../../core/services/task-service';
import type { Note, NoteDraft, NotePage, WorkspaceNoteTag } from '../../model/note.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { MarkdownEditor } from '../../shared/markdown-editor/markdown-editor';

const emptyDraft: NoteDraft = { title: '', body: '', tags: [] };

@Component({
  imports: [DatePipe, ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule, MenuModule, MarkdownEditor],
  selector: 'app-notes',
  styleUrl: './notes.css',
  templateUrl: './notes.html',
  host: { '(window:keydown)': 'handleSaveShortcut($event)' },
})
export class Notes {
  private readonly service = inject(NoteService);
  private readonly taskService = inject(TaskService);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected readonly workspaceId = computed(() => this.routeParams().get('id'));
  protected readonly workspaceLink = computed(() => {
    const id = this.workspaceId();
    return id === null ? ['/workspaces/personal'] : ['/workspaces/shared', id];
  });

  // The service defaults to the personal workspace when no ID is supplied.
  private scope(): [] | [string] {
    const id = this.workspaceId();
    return id === null ? [] : [id];
  }

  private readonly destroyRef = inject(DestroyRef);
  private readonly unsavedChanges = inject(UnsavedChanges);
  private readonly confirmation = inject(Confirmation);
  private listRequest?: Subscription;
  private editorRequest?: Subscription;
  protected readonly signedIn = inject(Session).signedIn;
  protected readonly page = signal<NotePage | null>(null);
  protected readonly searchInput = new FormControl('', { nonNullable: true });
  protected readonly search = signal('');
  protected readonly tagFilter = signal<number | null>(null);
  protected readonly tagInput = new FormControl('', { nonNullable: true });
  protected readonly inTrash = signal(false);
  protected readonly changingNotes = signal(false);
  protected readonly editorOpen = signal(false);
  protected readonly noteId = signal<number | null>(null);
  protected readonly listing = signal(false);
  protected readonly opening = signal(false);
  protected readonly saving = signal(false);
  protected readonly pinning = signal(false);
  protected readonly pinned = signal(false);
  protected readonly canEdit = signal(true);
  private readonly canTrash = signal(true);
  protected readonly noteActions = computed(() => {
    const id = this.noteId();
    return id === null ? [] : this.actionsFor(id, this.pinned(), this.canEdit(), this.canTrash());
  });
  protected readonly rowActions = computed(() => new Map(
    this.page()?.data.map(note => [note.id, this.actionsFor(note.id, note.pinned, note.can_edit, note.can_trash)]),
  ));
  protected readonly listError = signal('');
  protected readonly tagError = signal('');
  protected readonly editorError = signal('');
  protected readonly selectedText = signal('');
  protected readonly taskTitle = new FormControl('', { nonNullable: true });
  protected readonly reviewingTask = signal(false);
  protected readonly creatingTask = signal(false);
  protected readonly taskFeedback = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', Validators.required],
    body: [''],
    tags: new FormControl<string[]>([], { nonNullable: true }),
  });
  private readonly savedDraft = signal(emptyDraft);
  private readonly draft = toSignal(this.form.valueChanges, { initialValue: emptyDraft });
  private readonly tagQuery = toSignal(this.tagInput.valueChanges, { initialValue: '' });
  protected readonly availableTags = computed(() => {
    const query = this.tagQuery().trim().toLowerCase();
    const attached = new Set(this.draft().tags?.map(tag => tag.toLowerCase()));
    return (this.page()?.tags ?? []).filter(({ name }) => {
      const normalizedName = name.toLowerCase();
      return normalizedName.includes(query) && !attached.has(normalizedName);
    });
  });
  protected readonly hasUnsavedChanges = computed(() => {
    if (!this.signedIn() || !this.editorOpen()) return false;

    const saved = this.savedDraft();
    const draft = this.draft();
    const tags = draft.tags ?? [];
    return draft.title !== saved.title || draft.body !== saved.body
      || tags.length !== saved.tags.length || tags.some((tag, index) => tag !== saved.tags[index]);
  });

  // Load private data only after the session is confirmed.
  constructor() {
    this.destroyRef.onDestroy(this.unsavedChanges.watch(this.hasUnsavedChanges));
    effect(() => {
      const signedIn = this.signedIn();
      this.workspaceId();
      this.listRequest?.unsubscribe();
      this.editorRequest?.unsubscribe();
      this.page.set(null);
      this.searchInput.reset();
      this.search.set('');
      this.tagFilter.set(null);
      this.tagError.set('');
      this.inTrash.set(false);
      this.resetEditor();
      if (signedIn) {
        untracked(() => {
          this.loadPage(1);
          const linkedNote = Number(this.route.snapshot.queryParamMap.get('note'));
          if (Number.isSafeInteger(linkedNote) && linkedNote > 0) void this.openNote(linkedNote);
        });
      }
    });
  }

  // Copy the selection into a task draft without editing the source note.
  protected reviewTask(): void {
    const title = this.selectedText().replace(/\s+/g, ' ').trim();
    if (this.workspaceId() !== null || !title || this.noteId() === null) return;

    this.taskTitle.setValue(title);
    this.taskFeedback.set('');
    this.reviewingTask.set(true);
  }

  protected createTask(): void {
    const id = this.noteId();
    const title = this.taskTitle.value.trim();
    if (this.workspaceId() !== null || id === null || !title || this.creatingTask()) return;

    this.taskFeedback.set('');
    this.creatingTask.set(true);
    this.taskService.create(title, id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.creatingTask.set(false)),
    ).subscribe({
      next: () => {
        if (this.noteId() !== id) return;
        this.reviewingTask.set(false);
        this.taskFeedback.set('Task created.');
      },
      error: () => {
        if (this.noteId() === id) this.taskFeedback.set('Could not create the task. Try again.');
      },
    });
  }

  // Replace the list with the requested page.
  protected loadPage(page: number): void {
    this.listRequest?.unsubscribe();
    this.listError.set('');
    this.listing.set(true);
    const request = this.inTrash()
      ? this.service.listTrash(page, ...this.scope())
      : this.service.list(page, this.search(), this.tagFilter(), ...this.scope());
    this.listRequest = request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.listing.set(false)),
    ).subscribe({
      next: result => this.page.set(result),
      error: () => this.listError.set('Could not load notes. Try again.'),
    });
  }

  // Open Trash or return to active notes without discarding edits silently.
  protected async switchList(): Promise<void> {
    if (this.saving() || this.pinning() || this.changingNotes() || !(await this.unsavedChanges.confirmDiscard())) return;
    this.resetEditor();
    this.inTrash.update(value => !value);
    this.page.set(null);
    this.loadPage(1);
  }

  // Share the same commands between the row and editor menus.
  private actionsFor(id: number, pinned: boolean, canEdit = true, canTrash = true): MenuItem[] {
    return [
      ...(canEdit ? [{
        label: pinned ? 'Unpin' : 'Pin to top',
        icon: 'pi pi-thumbtack',
        command: () => this.togglePin(id, pinned),
      }] : []),
      ...(canTrash ? [{
        label: 'Move to Trash',
        icon: 'pi pi-trash',
        command: () => this.trashNote(id),
      }] : []),
    ];
  }

  // Moving the open note to Trash may discard its draft.
  private async trashNote(id: number): Promise<void> {
    if (this.opening() || this.saving() || this.pinning() || this.changingNotes()) return;
    const discardingDraft = id === this.noteId() && this.hasUnsavedChanges();
    const confirmed = await this.confirmation.ask({
      title: 'Move note to Trash?',
      message: discardingDraft
        ? 'Your unsaved changes will be lost. You can restore the last saved version from Trash for 30 days.'
        : 'You can restore this note from Trash for 30 days.',
      confirmLabel: 'Move to Trash',
    });
    if (!confirmed || !this.signedIn() || this.destroyRef.destroyed) return;

    const error = id === this.noteId() ? this.editorError : this.listError;
    error.set('');
    this.changingNotes.set(true);
    this.editorRequest = this.service.moveToTrash(id, ...this.scope()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.changingNotes.set(false)),
    ).subscribe({
      next: () => {
        if (id === this.noteId()) this.resetEditor();
        this.loadPage(1);
      },
      error: () => error.set('Could not move the note to Trash. Try again.'),
    });
  }

  // Return a note to the active list and refresh Trash.
  protected restoreNote(id: number): void {
    if (this.changingNotes()) return;
    this.listError.set('');
    this.changingNotes.set(true);
    this.editorRequest = this.service.restore(id, ...this.scope()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.changingNotes.set(false)),
    ).subscribe({
      next: () => this.loadPage(1),
      error: () => this.listError.set('Could not restore the note. It may have expired.'),
    });
  }

  // Run a new search from the first page without disturbing the editor.
  protected searchNotes(query: string): void {
    this.search.set(query.trim());
    this.page.set(null);
    this.loadPage(1);
  }

  protected clearSearch(): void {
    this.searchInput.reset();
    this.searchNotes('');
  }

  // Filter active notes by one workspace tag without replacing the draft.
  protected filterByTag(value: string): void {
    this.tagFilter.set(value ? Number(value) : null);
    this.loadPage(1);
  }

  // Add or remove tags in the draft. Save persists the changes.
  protected addTag(value = this.tagInput.value): void {
    const entered = value.trim();
    const existing = this.page()?.tags?.find(tag => tag.name.toLowerCase() === entered.toLowerCase());
    const name = existing?.name ?? entered;
    const tags = this.form.controls.tags.value;
    if (!name || tags.some(tag => tag.toLowerCase() === name.toLowerCase())) return;

    this.form.controls.tags.setValue([...tags, name]);
    this.tagInput.reset();
  }

  protected removeTag(name: string): void {
    this.form.controls.tags.setValue(this.form.controls.tags.value.filter(tag => tag !== name));
  }

  // Apply the confirmed removal to the list and any open draft.
  protected async confirmTagDeletion(tag: WorkspaceNoteTag): Promise<void> {
    if (this.saving() || this.pinning() || this.opening() || this.changingNotes()) return;

    const affected = tag.notes_count === 1 ? '1 note' : `${tag.notes_count} notes`;
    const confirmed = await this.confirmation.ask({
      title: `Delete “${tag.name}” permanently?`,
      message: tag.notes_count
        ? `This will remove the tag from ${affected}, including any notes in Trash. Your notes and their contents will be kept.`
        : 'This tag is unused and will be removed from your workspace.',
      confirmLabel: 'Delete tag',
    });
    if (!confirmed || !this.signedIn() || this.destroyRef.destroyed) return;
    this.tagError.set('');
    this.changingNotes.set(true);
    this.editorRequest = this.service.deleteTag(tag.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.changingNotes.set(false)),
    ).subscribe({
      next: () => {
        this.page.update(page => page && { ...page, tags: page.tags?.filter(item => item.id !== tag.id) });
        const keepTag = (name: string) => name.toLowerCase() !== tag.name.toLowerCase();
        this.savedDraft.update(draft => ({ ...draft, tags: draft.tags.filter(keepTag) }));
        this.form.controls.tags.setValue(this.form.controls.tags.value.filter(keepTag));
        if (this.tagFilter() === tag.id) this.tagFilter.set(null);
        this.loadPage(1);
      },
      error: () => this.tagError.set('Could not delete the tag. Try again.'),
    });
  }

  // Start a new draft.
  protected async newNote(): Promise<void> {
    if (this.saving() || this.pinning() || this.changingNotes() || !(await this.unsavedChanges.confirmDiscard())) return;
    this.startDraft();
  }

  // Reset the editor after the current draft may be discarded.
  private startDraft(): void {
    this.editorRequest?.unsubscribe();
    this.noteId.set(null);
    this.editorError.set('');
    this.loadDraft(emptyDraft);
    this.editorOpen.set(true);
  }

  // Open a saved note and discard stale network responses on selection changes.
  protected async openNote(id: number): Promise<void> {
    if (this.saving() || this.pinning() || this.changingNotes() || this.noteId() === id
      || !(await this.unsavedChanges.confirmDiscard())) return;
    this.startDraft();
    this.opening.set(true);
    this.editorRequest = this.service.open(id, ...this.scope()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.opening.set(false)),
    ).subscribe({
      next: ({ data }) => this.loadDraft(data),
      error: () => {
          this.resetEditor();
        this.listError.set('Could not open this note.');
      },
    });
  }

  // Return to the list and clear the editor.
  protected async closeEditor(): Promise<void> {
    if (this.saving() || this.pinning() || this.changingNotes() || !(await this.unsavedChanges.confirmDiscard())) return;
    this.resetEditor();
  }

  // Clear the editor when leaving it or losing access to the session.
  private resetEditor(): void {
    this.editorRequest?.unsubscribe();
    this.editorOpen.set(false);
    this.noteId.set(null);
    this.editorError.set('');
    this.loadDraft(emptyDraft);
  }

  // Share the form's Save action with the keyboard shortcut.
  protected handleSaveShortcut(event: KeyboardEvent): void {
    if (!this.signedIn() || !this.editorOpen() || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;

    event.preventDefault();
    if (!this.confirmation.request()) this.save();
  }

  // Save the draft and refresh the newest notes.
  protected save(): void {
    if (this.saving() || this.pinning() || this.changingNotes() || this.opening() || !this.editorOpen() || !this.canEdit()) return;

    const draft = this.form.getRawValue();
    this.editorError.set('');
    if (!draft.title.trim()) {
      this.editorError.set('Enter a title.');
      return;
    }

    this.saving.set(true);
    this.editorRequest = this.service.save(this.noteId(), draft, ...this.scope()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: ({ data }) => {
        this.loadDraft(data);
        this.loadPage(1);
      },
      error: () => this.editorError.set('Could not save the note. Try again.'),
    });
  }

  // Change list priority without replacing the open draft.
  private togglePin(id: number, pinned: boolean): void {
    if (this.opening() || this.saving() || this.pinning() || this.changingNotes()) return;

    const error = id === this.noteId() ? this.editorError : this.listError;
    error.set('');
    this.pinning.set(true);
    this.editorRequest = this.service.setPinned(id, !pinned, ...this.scope()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pinning.set(false)),
    ).subscribe({
      next: ({ data }) => {
        if (id === this.noteId()) this.pinned.set(data.pinned);
        this.loadPage(1);
      },
      error: () => error.set('Could not update the pin. Try again.'),
    });
  }

  // Replace editor values with the current server version.
  private loadDraft(note: Note | NoteDraft): void {
    if (!('id' in note) || note.id !== this.noteId()) {
      this.selectedText.set('');
      this.reviewingTask.set(false);
      this.taskFeedback.set('');
    }
    const draft = {
      title: note.title,
      body: note.body,
      tags: 'id' in note ? note.tags.map(tag => tag.name) : note.tags,
    };
    this.noteId.set('id' in note ? note.id : null);
    this.canEdit.set(!('id' in note) || note.can_edit !== false);
    this.canTrash.set(!('id' in note) || note.can_trash !== false);
    this.pinned.set('pinned' in note && note.pinned);
    this.savedDraft.set(draft);
    this.form.reset(draft);
    this.tagInput.reset();
  }
}
