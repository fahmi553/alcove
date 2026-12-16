import { Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

// Shared confirmation for actions that need an explicit decision.
@Component({
  selector: 'app-confirmation-dialog',
  imports: [ButtonModule, DialogModule],
  templateUrl: './confirmation-dialog.html',
})
export class ConfirmationDialog {
  readonly visible = input.required<boolean>();
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly destructive = input(false);
  readonly cancelled = output<void>();
  readonly confirmed = output<void>();
}
