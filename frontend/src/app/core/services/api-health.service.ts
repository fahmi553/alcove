import { inject, Injectable } from '@angular/core';
import {HttpClient } from '@angular/common/http';
import { HealthResponse } from '../../model/api-health.model';

@Injectable({providedIn: 'root'})
export class ApiHealthService {
  private readonly http = inject(HttpClient);

  checkHealth(){
    return this.http.get<HealthResponse>('/api/v1/health');
  }
}
