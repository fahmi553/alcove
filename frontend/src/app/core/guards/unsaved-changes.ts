import { inject, Injectable } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';

@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly confirmation = inject(Confirmation);
  private hasChanges?: () => boolean;

  // Let app-wide actions check the active editor before leaving it.
  watch(check: () => boolean): () => void {
    this.hasChanges = check;
    return () => {
      if (this.hasChanges === check) this.hasChanges = undefined;
    };
  }

  // Ask before discarding a draft inside Alcove.
  confirmDiscard(): boolean | Promise<boolean> {
    return !this.hasChanges?.() || this.confirmation.ask({
      title: 'Discard unsaved changes?',
      message: 'Your edits to this note will be lost.',
      confirmLabel: 'Discard changes',
    });
  }
}

export const unsavedChangesGuard: CanDeactivateFn<unknown> = () => inject(UnsavedChanges).confirmDiscard();
