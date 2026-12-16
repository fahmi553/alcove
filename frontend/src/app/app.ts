import { HealthResponse } from './model/api-health.model';
import { Component, signal, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { Header } from './features/layouts/header/header';
import { Footer } from './features/layouts/footer/footer';
import { Sidebar } from './features/layouts/sidebar/sidebar';
import { Session } from './core/auth/session';
import { AuthService } from './core/services/auth-service';
import { ApiHealthService } from './core/services/api-health.service';
import { Confirmation } from './shared/confirmation-dialog/confirmation';
import { ConfirmationDialog } from './shared/confirmation-dialog/confirmation-dialog';

@Component({
  imports: [RouterOutlet, Header, Footer, Sidebar, ConfirmationDialog],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('frontend');
  private readonly apiHealth = inject(ApiHealthService)
  protected readonly health = signal<HealthResponse | null>(null);
  protected readonly isChecking = signal(false);
  protected readonly healthError = signal('');
  protected readonly signedIn = inject(Session).signedIn;
  protected readonly confirmation = inject(Confirmation);

  // Check whether the browser already has a Laravel session.
  constructor() {
    const session = inject(Session);
    inject(AuthService).getCurrentUser().pipe(takeUntilDestroyed()).subscribe({
      next: () => session.restore(true),
      error: error => {
        if (error.status === 401) {
          session.restore(false);
        }
      },
    });
  }

  checkApiHealth() {
    this.health.set(null);
    this.healthError.set('');
    this.isChecking.set(true);
    this.apiHealth.checkHealth().subscribe({
      next: (response) => {
        this.health.set(response);
        this.isChecking.set(false);
        console.log('API Health Check Response:', response);
      },
      error: (error) => {
        this.isChecking.set(false);
        this.healthError.set('Could not  reach the Alcove API. Try again.');
        console.error('API Health Check Error:', error);
      }
    });
  }


}
