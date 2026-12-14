import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { rateLimitMessage } from './rate-limit-message';

describe('rateLimitMessage', () => {
  it('shows the wait time returned by Laravel', () => {
    const error = new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': '25' }) });
    expect(rateLimitMessage(error)).toBe('Too many attempts. Try again in 25 seconds.');
  });

  it('shows a fallback when no wait time is available', () => {
    expect(rateLimitMessage(new HttpErrorResponse({ status: 429 })))
      .toBe('Too many attempts. Please try again later.');
  });

  it('leaves unrelated errors to the caller', () => {
    expect(rateLimitMessage(new HttpErrorResponse({ status: 422 }))).toBeUndefined();
  });
});
