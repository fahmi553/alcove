import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { injectPersonalWorkspaceState } from '../personal-workspace/personal-workspace-state';

@Component({
  imports: [RouterLink, ButtonModule],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly personal = injectPersonalWorkspaceState();
}
