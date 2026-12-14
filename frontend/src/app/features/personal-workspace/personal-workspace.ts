import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectPersonalWorkspaceState } from './personal-workspace-state';

@Component({
  imports: [RouterLink],
  selector: 'app-personal-workspace',
  styleUrl: './personal-workspace.css',
  templateUrl: './personal-workspace.html',
})
export class PersonalWorkspace {
  protected readonly personal = injectPersonalWorkspaceState();
}
