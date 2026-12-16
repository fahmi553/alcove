import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { Session } from '../../core/auth/session';
import { UnsavedChanges } from '../../core/guards/unsaved-changes';
import { NoteService } from '../../core/services/note-service';
import type { Note } from '../../model/note.model';
import { Notes } from './notes';

describe('Notes editor', () => {
  it('keeps the leave warning after a failed save and clears it after Ctrl+S succeeds', async () => {
    let result = new Subject<{ data: Note }>();
    const save = vi.fn(() => result);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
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
      expect(changes.confirmDiscard()).toBe(false);
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(true);

      const shortcut = () => new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
      const first = shortcut();
      window.dispatchEvent(first);
      expect(first.defaultPrevented).toBe(true);
      expect(save).toHaveBeenCalledWith(null, { title: 'Trip ideas', body: '', tags: [] });
      result.error(new Error('Save failed'));
      expect(changes.confirmDiscard()).toBe(false);

      result = new Subject<{ data: Note }>();
      window.dispatchEvent(shortcut());
      result.next({ data: { id: 1, title: 'Trip ideas', body: '', tags: [], pinned: false, updated_at: '2026-12-15T00:00:00Z' } });
      result.complete();
      await fixture.whenStable();
      expect(changes.confirmDiscard()).toBe(true);
      const afterSave = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(afterSave);
      expect(afterSave.defaultPrevented).toBe(false);
    } finally {
      confirm.mockRestore();
    }
  });
});
