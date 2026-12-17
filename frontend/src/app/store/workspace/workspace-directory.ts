import { DOCUMENT, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, fromEvent, pipe, switchMap, tap } from 'rxjs';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import type { Workspace } from '../../model/workspace.model';

interface WorkspaceDirectoryState {
  shared: Workspace[];
  status: 'idle' | 'loading' | 'ready' | 'error';
}

const initialState: WorkspaceDirectoryState = { shared: [], status: 'idle' };

// Share the workspace directory between Dashboard and navigation.
export const WorkspaceDirectory = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store, api = inject(WorkspaceService)) => {
    let revision = 0;
    const sort = (workspaces: Workspace[]) => [...workspaces].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
    const add = (workspaces: Workspace[]) => patchState(store, state => {
      const byId = new Map([...state.shared, ...workspaces].map(workspace => [workspace.id, workspace]));
      return { shared: sort([...byId.values()]) };
    });

    return {
      remember(workspace: Workspace): void {
        revision++;
        add([workspace]);
      },
      forget(id: number): void {
        revision++;
        patchState(store, state => ({ shared: state.shared.filter(workspace => workspace.id !== id) }));
      },
      load: rxMethod<boolean | null>(pipe(
        switchMap(signedIn => {
          if (!signedIn) {
            patchState(store, initialState);
            return EMPTY;
          }

          patchState(store, { status: 'loading' });
          const requestRevision = revision;
          return api.listShared().pipe(
            tap(({ data }) => {
              // Keep a confirmed local membership change if this request started earlier.
              if (requestRevision === revision) patchState(store, { shared: sort(data) });
              patchState(store, { status: 'ready' });
            }),
            catchError(() => {
              patchState(store, { status: 'error' });
              return EMPTY;
            }),
          );
        }),
      )),
    };
  }),
  withHooks({
    onInit(store, session = inject(Session), browser = inject(DOCUMENT).defaultView) {
      store.load(session.signedIn);
      if (browser) {
        fromEvent(browser, 'focus').pipe(takeUntilDestroyed()).subscribe(() => store.load(session.signedIn()));
      }
    },
  }),
);
