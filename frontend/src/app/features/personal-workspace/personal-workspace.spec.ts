import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';

describe('Personal workspace route', () => {
  it('loads the signed-in workspace when opened directly', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: WorkspaceService,
          useValue: {
            getPersonalWorkspace: () => of({ data: { id: 1, name: 'Personal Workspace', type: 'personal' } }),
          },
        },
      ],
    });
    TestBed.inject(Session).confirmSignIn();

    const harness = await RouterTestingHarness.create('/workspaces/personal');
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.querySelector('h2')?.textContent?.trim()).toBe('Personal Workspace');
    expect(harness.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe('/');
  });
});
