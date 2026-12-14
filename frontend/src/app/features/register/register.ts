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
import type { Registration } from '../../model/registration.model';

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
  private readonly serverErrors = signal<Partial<Record<keyof Registration, string>>>({});
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(15)]],
    password_confirmation: ['', Validators.required],
  });

  // Prefer the server error, then explain the field's local validation error.
  protected fieldError(field: keyof Registration): string | undefined {
    const serverError = this.serverErrors()[field];
    if (serverError) return serverError;

    const control = this.form.controls[field];
    if (!control.touched) return;

    if (control.hasError('required')) {
      return field === 'password_confirmation' ? 'Confirm your password.' : `Enter your ${field}.`;
    }
    if (control.hasError('email')) return 'Enter a valid email address.';
    if (control.hasError('minlength')) return 'Use at least 15 characters.';
    if (field === 'password_confirmation' && control.value !== this.form.controls.password.value) {
      return 'Passwords do not match.';
    }
    return undefined;
  }

  // Clear a server error when the field it describes is edited.
  protected clearFieldError(field: keyof Registration): void {
    this.serverErrors.update(errors => ({ ...errors, [field]: undefined }));
  }

  // Confirm the new session before opening the dashboard.
  protected submit(): void {
    if (this.submitting()) return;

    this.message.set('');
    this.serverErrors.set({});
    this.form.markAllAsTouched();
    const details = this.form.getRawValue();
    if (this.form.invalid || details.password !== details.password_confirmation) return;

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

        if (error.status === 422) {
          const errors: Partial<Record<keyof Registration, string>> = {};
          for (const field of Object.keys(this.form.controls) as (keyof Registration)[]) {
            const messages = error.error?.errors?.[field];
            if (Array.isArray(messages) && typeof messages[0] === 'string') errors[field] = messages[0];
          }
          if (Object.keys(errors).length) {
            this.serverErrors.set(errors);
            return;
          }
        }

        const message = error.status === 422 ? error.error?.message : undefined;
        this.message.set(typeof message === 'string' ? message : 'Could not complete registration. Try signing in if the account was created.');
      },
    });
  }
}
