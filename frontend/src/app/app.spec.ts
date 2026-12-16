import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { App } from './app';
import { AuthService } from './core/services/auth-service';

describe('App', () => {
  let currentUser: Subject<unknown>;
  let logout: Subject<void>;

  beforeEach(async () => {
    currentUser = new Subject<unknown>();
    logout = new Subject<void>();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { getCurrentUser: () => currentUser, logout: () => logout } },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Alcove');
  });

  it('shows the sidebar after the session is confirmed', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-sidebar')).toBeNull();

    currentUser.next({ id: 1 });
    await fixture.whenStable();
    expect(compiled.querySelector('app-sidebar')).not.toBeNull();
    expect(compiled.querySelector('app-footer')).toBeNull();
  });

  it('changes the layout after logout succeeds', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(App);
    currentUser.next({ id: 1 });
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const button = Array.from(compiled.querySelectorAll<HTMLButtonElement>('app-header button'))
      .find(item => item.textContent?.trim() === 'Sign out');
    expect(button).toBeDefined();
    button?.click();
    expect(navigate).not.toHaveBeenCalled();
    expect(compiled.querySelector('app-sidebar')).not.toBeNull();

    logout.next(undefined);
    logout.complete();
    await fixture.whenStable();
    expect(compiled.querySelector('app-sidebar')).toBeNull();
    expect(compiled.querySelector('app-header a')?.textContent).toBe('Sign in');
    expect(compiled.querySelector('app-footer')).not.toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
