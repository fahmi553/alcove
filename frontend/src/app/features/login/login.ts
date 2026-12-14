import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../core/services/auth-service';
import { Session } from '../../core/auth/session';
import { rateLimitMessage } from '../../core/auth/rate-limit-message';
import { catchError, EMPTY, switchMap, throwError } from 'rxjs';

@Component({
  imports: [InputTextModule, ReactiveFormsModule, ButtonModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  protected readonly loginForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly message = signal('');
  private readonly authService = inject(AuthService);
  private readonly session = inject(Session);

  // Show validation errors before submitting credentials.
  onSubmit(): void {
    this.message.set('');
    this.loginForm.markAllAsTouched();
    if (this.loginForm.invalid) return;

    const { email, password } = this.loginForm.getRawValue();
    this.authService.login(email, password).pipe(
      catchError(error => {
        if (error.status === 401) {
          this.message.set('Invalid email or password.');
          return EMPTY;
        }
        return throwError(() => error);
      }),
      switchMap(() => this.authService.getCurrentUser()),
    ).subscribe({
      next: () => this.session.confirmSignIn(),
      error: error => this.message.set(rateLimitMessage(error) ?? 'Could not sign in. Please try again.'),
    });
  }
}
