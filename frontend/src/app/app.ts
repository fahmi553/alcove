import { HealthResponse } from './model/api-health.model';
import { Component, signal, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ApiHealthService } from './core/services/api-health.service';

@Component({
  imports: [RouterOutlet, ButtonModule, ],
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
