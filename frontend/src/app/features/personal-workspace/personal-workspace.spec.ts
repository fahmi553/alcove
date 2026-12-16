import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { Session } from '../../core/auth/session';
import { NoteService } from '../../core/services/note-service';
import { WorkspaceService } from '../../core/services/workspace-service';

describe('Personal workspace route', () => {
  it('loads the signed-in workspace when opened directly', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: NoteService,
          useValue: { list: () => of({ data: [], meta: { current_page: 1, last_page: 1 } }) },
        },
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

    const notesLink = Array.from(harness.routeNativeElement?.querySelectorAll('a') ?? [])
      .find((link) => link.textContent?.trim() === 'Open Notes');
    expect(notesLink).toBeDefined();
    notesLink?.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/workspaces/personal/notes');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent?.trim()).toBe('Notes');
  });
});
