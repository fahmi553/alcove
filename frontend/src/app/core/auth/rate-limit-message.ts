import type { HttpErrorResponse } from '@angular/common/http';

// Explain when a throttled request can be retried.
export function rateLimitMessage(error: HttpErrorResponse): string | undefined {
  if (error.status !== 429) return;

  const seconds = Number(error.headers.get('Retry-After'));
  if (Number.isSafeInteger(seconds) && seconds > 0) {
    return `Too many attempts. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`;
  }

  return 'Too many attempts. Please try again later.';
}
