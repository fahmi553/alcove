import { Injectable, signal } from '@angular/core';
import type { ConfirmationRequest } from '../../model/confirmation.model';

// Coordinate the app's single confirmation dialog.
@Injectable({ providedIn: 'root' })
export class Confirmation {
  private readonly pending = signal<ConfirmationRequest | null>(null);
  private resolve?: (confirmed: boolean) => void;
  readonly request = this.pending.asReadonly();

  ask(request: ConfirmationRequest): Promise<boolean> {
    if (this.pending()) return Promise.resolve(false);

    return new Promise(resolve => {
      this.resolve = resolve;
      this.pending.set(request);
    });
  }

  respond(confirmed: boolean): void {
    const resolve = this.resolve;
    this.resolve = undefined;
    this.pending.set(null);
    resolve?.(confirmed);
  }
}
