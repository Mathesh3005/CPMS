import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="spinner" [class.spinner-lg]="large()" role="status" aria-label="Loading">
      <span class="spinner-ring"></span>
    </span>
  `,
})
export class SpinnerComponent {
  readonly large = input<boolean>(false);
}
