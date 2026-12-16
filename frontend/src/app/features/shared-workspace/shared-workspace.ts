import { TitleCasePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';

@Component({
  selector: 'app-shared-workspace',
  imports: [RouterLink, TitleCasePipe],
  templateUrl: './shared-workspace.html',
})
export class SharedWorkspace {
  private readonly api = inject(WorkspaceService);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(Session);

  // Fetch the overview through the authorized endpoint on each workspace switch.
  protected readonly overview = toSignal(combineLatest([toObservable(this.session.signedIn), this.route.paramMap]).pipe(
    switchMap(([signedIn, params]) => {
      if (signedIn !== true) return of({ status: signedIn === null ? 'loading' as const : 'signed-out' as const });

      const id = Number(params.get('id'));
      if (!Number.isSafeInteger(id) || id < 1) return of({ status: 'missing' as const });

      return this.api.getShared(id).pipe(
        map(({ data }) => ({ status: 'ready' as const, workspace: data })),
        startWith({ status: 'loading' as const }),
        catchError(error => of({ status: error.status === 404 ? 'missing' as const : 'error' as const })),
      );
    }),
  ), { initialValue: { status: 'loading' as const } });
}
