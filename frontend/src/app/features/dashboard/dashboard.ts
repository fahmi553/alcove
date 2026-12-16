import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { finalize } from 'rxjs';
import { WorkspaceService } from '../../core/services/workspace-service';
import { WorkspaceDirectory } from '../../store/workspace/workspace-directory';
import { injectPersonalWorkspaceState } from '../personal-workspace/personal-workspace-state';

@Component({
  imports: [RouterLink, ReactiveFormsModule, ButtonModule, InputTextModule],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly personal = injectPersonalWorkspaceState();
  protected readonly directory = inject(WorkspaceDirectory);
  protected readonly workspaceName = new FormControl('', { nonNullable: true });
  protected readonly creating = signal(false);
  protected readonly saving = signal(false);
  protected readonly createError = signal('');
  private readonly api = inject(WorkspaceService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected closeCreate(): void {
    this.creating.set(false);
    this.createError.set('');
    this.workspaceName.reset();
  }

  // Publish the new workspace to navigation before opening its overview.
  protected createWorkspace(): void {
    if (this.saving()) return;
    const name = this.workspaceName.value.trim();
    if (!name) {
      this.createError.set('Enter a workspace name.');
      return;
    }

    this.createError.set('');
    this.saving.set(true);
    this.api.createShared(name).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: ({ data }) => {
        if (!this.personal.signedIn()) return;
        this.directory.remember(data);
        this.closeCreate();
        void this.router.navigate(['/workspaces/shared', data.id]);
      },
      error: error => this.createError.set(error.error?.errors?.name?.[0] ?? 'Could not create the workspace. Try again.'),
    });
  }
}
