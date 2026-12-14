import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { finalize, switchMap } from 'rxjs';
import { Session } from '../../core/auth/session';
import { rateLimitMessage } from '../../core/auth/rate-limit-message';
import { AuthService } from '../../core/services/auth-service';

@Component({
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule],
  selector: 'app-register',
  styleUrl: '../login/login.css',
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly submitting = signal(false);
  protected readonly message = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(15)]],
    password_confirmation: ['', Validators.required],
  });

  // Confirm the new session before opening the dashboard.
  protected submit(): void {
    if (this.submitting()) return;

    this.message.set('');
    const details = this.form.getRawValue();
    if (this.form.invalid) {
      this.message.set('Enter your name, a valid email, and a password of at least 15 characters. Confirm your password.');
      return;
    }
    if (details.password !== details.password_confirmation) {
      this.message.set('Passwords do not match.');
      return;
    }

    this.submitting.set(true);
    this.auth.register(details).pipe(
      switchMap(() => this.auth.getCurrentUser()),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: () => {
        this.session.confirmSignIn();
        void this.router.navigateByUrl('/');
      },
      error: (error: HttpErrorResponse) => {
        const retryMessage = rateLimitMessage(error);
        if (retryMessage) {
          this.message.set(retryMessage);
          return;
        }

        const message = error.status === 422 ? error.error?.message : undefined;
        this.message.set(typeof message === 'string' ? message : 'Could not complete registration. Try signing in if the account was created.');
      },
    });
  }
}
