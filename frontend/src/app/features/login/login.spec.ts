import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { AuthService } from '../../core/services/auth-service';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let login: Subject<void>;
  let currentUser: Subject<unknown>;

  beforeEach(async () => {
    login = new Subject<void>();
    currentUser = new Subject<unknown>();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: () => login, getCurrentUser: () => currentUser } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows progress until the session is confirmed, then opens the dashboard', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const page = fixture.nativeElement as HTMLElement;
    const email = page.querySelector<HTMLInputElement>('#email')!;
    const password = page.querySelector<HTMLInputElement>('#password')!;
    email.value = 'test@example.test';
    email.dispatchEvent(new Event('input'));
    password.value = 'test password';
    password.dispatchEvent(new Event('input'));
    const button = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    button.click();
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Signing in');

    login.next(undefined);
    login.complete();
    expect(navigate).not.toHaveBeenCalled();

    currentUser.next({ id: 1 });
    currentUser.complete();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(button.disabled).toBe(false);
  });
});
