import { TitleCasePipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { catchError, combineLatest, finalize, map, of, startWith, switchMap } from 'rxjs';
import { Session } from '../../core/auth/session';
import { WorkspaceService } from '../../core/services/workspace-service';
import type { WorkspaceMember } from '../../model/workspace.model';
import { Confirmation } from '../../shared/confirmation-dialog/confirmation';
import { WorkspaceDirectory } from '../../store/workspace/workspace-directory';

@Component({
  selector: 'app-shared-workspace',
  imports: [RouterLink, TitleCasePipe, ReactiveFormsModule, ButtonModule, InputTextModule],
  templateUrl: './shared-workspace.html',
})
export class SharedWorkspace {
  private readonly api = inject(WorkspaceService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmation = inject(Confirmation);
  private readonly directory = inject(WorkspaceDirectory);
  private readonly refresh = signal(0);
  protected readonly inviteEmail = new FormControl('', { nonNullable: true });
  protected readonly inviting = signal(false);
  protected readonly inviteError = signal('');
  protected readonly inviteFeedback = signal('');
  protected readonly membershipBusy = signal(false);
  protected readonly membershipError = signal('');

  // Fetch the overview through the authorized endpoint on each workspace switch.
  protected readonly overview = toSignal(combineLatest([
    toObservable(this.session.signedIn), this.route.paramMap, toObservable(this.refresh),
  ]).pipe(
    switchMap(([signedIn, params]) => {
      if (signedIn !== true) return of({ status: signedIn === null ? 'loading' as const : 'signed-out' as const });

      const id = Number(params.get('id'));
      if (!Number.isSafeInteger(id) || id < 1) return of({ status: 'missing' as const });

      return this.api.getShared(id).pipe(
        map(({ data }) => ({ status: 'ready' as const, workspace: data })),
        startWith({ status: 'loading' as const }),
        catchError(error => {
          if (error.status === 404) {
            this.directory.forget(id);
            this.directory.load(true);
            return of({ status: 'missing' as const });
          }
          return of({ status: 'error' as const });
        }),
      );
    }),
  ), { initialValue: { status: 'loading' as const } });

  constructor() {
    effect(() => {
      this.overview();
      this.inviteEmail.reset();
      this.inviteError.set('');
      this.inviteFeedback.set('');
      this.membershipError.set('');
    });
  }

  protected async removeMember(member: WorkspaceMember): Promise<void> {
    const page = this.overview();
    if (page.status !== 'ready' || page.workspace.role !== 'owner' || member.role !== 'member' || this.membershipBusy()) return;

    const id = page.workspace.id;
    const confirmed = await this.confirmation.ask({
      title: 'Remove member?',
      message: `${member.name} will lose access to “${page.workspace.name}”.`,
      confirmLabel: 'Remove member',
    });
    if (!confirmed || this.destroyRef.destroyed || !this.isOpen(id)) return;

    this.membershipError.set('');
    this.membershipBusy.set(true);
    this.api.removeMember(id, member.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.membershipBusy.set(false)),
    ).subscribe({
      next: () => {
        if (this.isOpen(id)) this.refresh.update(value => value + 1);
      },
      error: () => {
        if (this.isOpen(id)) this.membershipError.set('Could not remove the member. Try again.');
      },
    });
  }

  protected async leaveWorkspace(): Promise<void> {
    const page = this.overview();
    if (page.status !== 'ready' || page.workspace.role !== 'member' || this.membershipBusy()) return;

    const id = page.workspace.id;
    const confirmed = await this.confirmation.ask({
      title: 'Leave workspace?',
      message: `You will lose access to “${page.workspace.name}”.`,
      confirmLabel: 'Leave workspace',
    });
    if (!confirmed || this.destroyRef.destroyed || !this.isOpen(id)) return;

    this.membershipError.set('');
    this.membershipBusy.set(true);
    this.api.leave(id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.membershipBusy.set(false)),
    ).subscribe({
      next: () => {
        this.directory.forget(id);
        if (this.isOpen(id)) void this.router.navigateByUrl('/');
      },
      error: () => {
        if (this.isOpen(id)) this.membershipError.set('Could not leave the workspace. Try again.');
      },
    });
  }

  protected sendInvitation(): void {
    const page = this.overview();
    const email = this.inviteEmail.value.trim();
    if (page.status !== 'ready' || page.workspace.role !== 'owner' || !email || this.inviting()) return;

    const id = page.workspace.id;
    this.inviteError.set('');
    this.inviteFeedback.set('');
    this.inviting.set(true);
    this.api.invite(id, email).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.inviting.set(false)),
    ).subscribe({
      next: () => {
        if (!this.isOpen(id)) return;
        this.inviteEmail.reset();
        this.inviteFeedback.set('Invitation sent.');
      },
      error: error => {
        if (this.isOpen(id)) this.inviteError.set(error.error?.errors?.email?.[0] ?? 'Could not send the invitation. Try again.');
      },
    });
  }

  private isOpen(id: number): boolean {
    const page = this.overview();
    return page.status === 'ready' && page.workspace.id === id;
  }
}
