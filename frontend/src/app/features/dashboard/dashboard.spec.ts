import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import { WorkspaceDirectory } from '../../store/workspace/workspace-directory';

describe('Dashboard shared workspaces', () => {
  it('adds an accepted invitation to the workspace directory', async () => {
    const shared = { id: 2, name: 'Family', type: 'shared', role: 'member' };
    const respondToInvitation = vi.fn(() => of({ data: shared }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: WorkspaceService,
          useValue: {
            getPersonalWorkspace: () => of({ data: { id: 1, name: 'Personal Workspace', type: 'personal' } }),
            listShared: () => of({ data: [] }),
            listInvitations: () => of({ data: [{ id: 5, workspace_name: 'Family' }] }),
            respondToInvitation,
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[aria-label="Accept invitation to Family"]')!.click();
    await harness.fixture.whenStable();

    expect(respondToInvitation).toHaveBeenCalledWith(5, 'accept');
    expect(TestBed.inject(WorkspaceDirectory).shared()).toEqual([shared]);
    expect(harness.routeNativeElement?.querySelector('[aria-label="Accept invitation to Family"]')).toBeNull();
  });

  it('creates a workspace, adds it to the directory, and opens its overview', async () => {
    const shared = { id: 2, name: 'Family', type: 'shared', role: 'owner' };
    const createShared = vi.fn(() => of({ data: shared }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: WorkspaceService,
          useValue: {
            getPersonalWorkspace: () => of({ data: { id: 1, name: 'Personal Workspace', type: 'personal' } }),
            listShared: () => of({ data: [] }),
            listInvitations: () => of({ data: [] }),
            createShared,
            getShared: () => of({ data: shared }),
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();

    harness.routeNativeElement!.querySelector('button')!.click();
    await harness.fixture.whenStable();
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#workspace-name')!;
    input.value = 'Family';
    input.dispatchEvent(new Event('input'));
    input.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();

    expect(createShared).toHaveBeenCalledWith('Family');
    expect(TestBed.inject(WorkspaceDirectory).shared()).toEqual([shared]);
    expect(TestBed.inject(Router).url).toBe('/workspaces/shared/2');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent?.trim()).toBe('Family');
    expect(harness.routeNativeElement?.textContent).toContain('Owner');
  });
});
