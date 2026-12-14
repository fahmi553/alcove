import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly state = signal<boolean | null>(null);
  readonly signedIn = this.state.asReadonly();

  // Restore the initial session without overwriting a completed sign-in.
  restore(signedIn: boolean): void {
    this.state.update(current => current ?? signedIn);
  }

  // Record a sign-in confirmed by the current-user endpoint.
  confirmSignIn(): void {
    this.state.set(true);
  }

  // Clear the signed-in state after Laravel ends the session.
  confirmSignOut(): void {
    this.state.set(false);
  }
}
