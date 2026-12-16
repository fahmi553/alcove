import { inject } from '@angular/core';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';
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
    const add = (workspaces: Workspace[]) => patchState(store, state => {
      const byId = new Map([...state.shared, ...workspaces].map(workspace => [workspace.id, workspace]));
      return { shared: [...byId.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id) };
    });

    return {
      remember(workspace: Workspace): void {
        add([workspace]);
      },
      load: rxMethod<boolean | null>(pipe(
        switchMap(signedIn => {
          if (!signedIn) {
            patchState(store, initialState);
            return EMPTY;
          }

          patchState(store, { status: 'loading' });
          return api.listShared().pipe(
            tap(({ data }) => {
              add(data);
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
    onInit(store, session = inject(Session)) {
      store.load(session.signedIn);
    },
  }),
);
