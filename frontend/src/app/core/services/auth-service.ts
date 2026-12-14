import { inject, Injectable } from '@angular/core';
import {HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';
import type { Registration } from '../../model/registration.model';

@Injectable({providedIn: 'root'})
export class AuthService {
  private readonly http = inject(HttpClient);

  prepareSession(){
    return this.http.get<void>('/sanctum/csrf-cookie')
  }

  // Prepare CSRF cookies before sending credentials.
  login(email: string, password: string) {
    return this.prepareSession().pipe(
      switchMap(() =>
        this.http.post<void>('/api/v1/login', { email, password })
      )
    );
  }

  // Prepare CSRF cookies before creating the account.
  register(details: Registration) {
    return this.prepareSession().pipe(
      switchMap(() => this.http.post<void>('/api/v1/register', details, {
        headers: { Accept: 'application/json' },
      })),
    );
  }

  // Fetch the user identified by the browser session.
  getCurrentUser() {
    return this.http.get<unknown>('/api/user', {
      headers: { Accept: 'application/json' },
    });
  }

  // End the current browser session.
  logout() {
    return this.http.post<void>('/api/v1/logout', null, {
      headers: { Accept: 'application/json' },
    });
  }
}
