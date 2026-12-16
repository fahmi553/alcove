import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { App } from './app';
import { AuthService } from './core/services/auth-service';
import { WorkspaceService } from './core/services/workspace-service';
import { UnsavedChanges } from './core/guards/unsaved-changes';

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
        { provide: WorkspaceService, useValue: { listShared: () => of({ data: [] }) } },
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

  it('uses the app dialog to cancel sign-out when a note has unsaved edits', async () => {
    const auth = TestBed.inject(AuthService);
    const requestLogout = vi.spyOn(auth, 'logout');
    TestBed.inject(UnsavedChanges).watch(() => true);
    const fixture = TestBed.createComponent(App);
    currentUser.next({ id: 1 });
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    Array.from(page.querySelectorAll('app-header button'))
      .find(button => button.textContent?.trim() === 'Sign out')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();

    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Discard unsaved changes?');
    Array.from(dialog.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Cancel')!.click();
    await fixture.whenStable();
    expect(requestLogout).not.toHaveBeenCalled();
  });
});
