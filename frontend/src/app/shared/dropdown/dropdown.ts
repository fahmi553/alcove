import { Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import type { DropdownOption } from '../../model/dropdown.model';

// Keep PrimeNG selects consistent across Alcove forms.
@Component({
  selector: 'app-dropdown',
  imports: [ReactiveFormsModule, SelectModule],
  template: `
    <p-select [inputId]="inputId()" [ariaLabelledBy]="inputId() + '-label'" [options]="options()" optionLabel="label" optionValue="value"
      [formControl]="control()" [readonly]="readOnly()" appendTo="body" class="w-full" />
  `,
})
export class Dropdown<T> {
  readonly inputId = input.required<string>();
  readonly options = input.required<DropdownOption<T>[]>();
  readonly control = input.required<FormControl<T>>();
  readonly readOnly = input(false);
}
