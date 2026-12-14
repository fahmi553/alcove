import { Component, inject } from '@angular/core';
import { InputTextModule } from 'primeng/inputtext';
import { LabelModule } from 'primeng/label';
import { Envelope } from '@primeicons/angular/envelope';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../core/services/auth-service';
import { switchMap } from 'rxjs';

@Component({
  imports: [LabelModule, InputTextModule, Envelope, ReactiveFormsModule, ButtonModule],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  loginForm: FormGroup;
  private readonly authService = inject(AuthService);

  constructor() {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required])
    });
  }

  onSubmit() {
    const { email, password } = this.loginForm.getRawValue();
    if (this.loginForm.valid) {
      this.authService.login(email, password).pipe(
        switchMap(() => this.authService.getCurrentUser())
      ).subscribe({
        next: () => console.log('Login session verified'),
        error: (error) => console.error('Login or session check failed', error.status),
      });
    }
    return true;
  }
}
