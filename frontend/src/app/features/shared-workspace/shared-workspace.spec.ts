import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { WorkspaceDirectory } from '../../store/workspace/workspace-directory';

describe('Shared workspace membership', () => {
  it('returns to Dashboard and removes a workspace from navigation after confirmed leaving', async () => {
    const workspace = { id: 2, name: 'Family', type: 'shared', role: 'member' };
    const leave = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: WorkspaceService,
          useValue: {
            getShared: () => of({ data: workspace }),
            listShared: () => of({ data: [workspace] }),
            getPersonalWorkspace: () => of({ data: { id: 1, name: 'Personal Workspace', type: 'personal' } }),
            listInvitations: () => of({ data: [] }),
            leave,
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();
    const harness = await RouterTestingHarness.create('/workspaces/shared/2');
    await harness.fixture.whenStable();
    const button = Array.from(harness.routeNativeElement!.querySelectorAll('button'))
      .find(item => item.textContent?.trim() === 'Leave workspace')!;
    button.click();
    const confirmation = TestBed.inject(Confirmation);
    expect(confirmation.request()?.title).toBe('Leave workspace?');
    expect(leave).not.toHaveBeenCalled();
    confirmation.respond(true);
    await Promise.resolve();
    await harness.fixture.whenStable();

    expect(leave).toHaveBeenCalledWith(2);
    expect(TestBed.inject(WorkspaceDirectory).shared()).toEqual([]);
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
