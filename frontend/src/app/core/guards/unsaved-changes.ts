import { DOCUMENT, inject, Injectable } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly document = inject(DOCUMENT);
  private hasChanges?: () => boolean;

  // Let app-wide actions check the active editor before leaving it.
  watch(check: () => boolean): () => void {
    this.hasChanges = check;
    return () => {
      if (this.hasChanges === check) this.hasChanges = undefined;
    };
  }

  // Ask before discarding a draft.
  confirmDiscard(): boolean {
    if (!this.hasChanges?.()) return true;
    return this.document.defaultView?.confirm('Discard your unsaved note changes?') ?? false;
  }
}

export const unsavedChangesGuard: CanDeactivateFn<unknown> = () => inject(UnsavedChanges).confirmDiscard();
