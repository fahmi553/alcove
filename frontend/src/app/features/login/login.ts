import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../core/services/auth-service';
import { Session } from '../../core/auth/session';
import { rateLimitMessage } from '../../core/auth/rate-limit-message';
import { switchMap } from 'rxjs';

@Component({
  imports: [InputTextModule, ReactiveFormsModule, ButtonModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  loginForm: FormGroup;
  protected readonly message = signal('');
  private readonly authService = inject(AuthService);
  private readonly session = inject(Session);

  constructor() {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required])
    });
  }

  onSubmit() {
    this.message.set('');
    const { email, password } = this.loginForm.getRawValue();
    if (this.loginForm.valid) {
      this.authService.login(email, password).pipe(
        switchMap(() => this.authService.getCurrentUser())
      ).subscribe({
        next: () => this.session.confirmSignIn(),
        error: (error) => {
          const message = rateLimitMessage(error);
          if (message) {
            this.message.set(message);
          } else {
            console.error('Login or session check failed', error.status);
          }
        },
      });
    }
    return true;
  }
}
