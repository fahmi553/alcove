import { DOCUMENT, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Session } from '../../../core/auth/session';
import { AuthService } from '../../../core/services/auth-service';
import { UnsavedChanges } from '../../../core/guards/unsaved-changes';

@Component({
  imports: [RouterLink],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header {
  private readonly document = inject(DOCUMENT);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly unsavedChanges = inject(UnsavedChanges);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly signedIn = this.session.signedIn;
  protected readonly signingOut = signal(false);
  protected readonly darkMode = signal(false);

  constructor() {
    const savedTheme = this.document.defaultView?.localStorage.getItem('alcove-theme');
    this.applyTheme(savedTheme === 'dark');
  }

  // Keep PrimeNG and Tailwind on the same theme selector.
  protected toggleTheme(): void {
    const dark = !this.darkMode();
    this.applyTheme(dark);
    this.document.defaultView?.localStorage.setItem('alcove-theme', dark ? 'dark' : 'light');
  }

  private applyTheme(dark: boolean): void {
    this.document.documentElement.classList.toggle('app-dark', dark);
    this.darkMode.set(dark);
  }

  // Keep the signed-in layout until the logout request succeeds.
  protected async signOut(): Promise<void> {
    if (this.signingOut() || !this.signedIn()) return;
    const decision = this.unsavedChanges.confirmDiscard();
    if (decision !== true && !(await decision)) return;

    this.signingOut.set(true);
    this.authService.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.signingOut.set(false)),
    ).subscribe({
      next: () => {
        this.session.confirmSignOut();
        void this.router.navigateByUrl('/login');
      },
      error: error => console.error('Sign out failed', error.status),
    });
  }
}
