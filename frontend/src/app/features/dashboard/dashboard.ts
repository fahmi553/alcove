import { Component, inject } from '@angular/core';
import { Session } from '../../core/auth/session';

@Component({
  imports: [],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly signedIn = inject(Session).signedIn;
}
