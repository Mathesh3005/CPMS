import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closed.emit()',
  },
  template: `
    <div class="modal-backdrop" (click)="closed.emit()">
      <section
        class="modal"
        [class.modal-wide]="wide()"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
        (click)="$event.stopPropagation()"
      >
        <header class="modal-head">
          <div>
            @if (eyebrow()) {
              <p class="eyebrow">{{ eyebrow() }}</p>
            }
            <h2>{{ title() }}</h2>
            @if (subtitle()) {
              <p>{{ subtitle() }}</p>
            }
          </div>
          <button type="button" class="icon-btn" aria-label="Close" (click)="closed.emit()">×</button>
        </header>
        <div class="modal-body">
          <ng-content></ng-content>
        </div>
      </section>
    </div>
  `,
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly eyebrow = input<string>('');
  readonly subtitle = input<string>('');
  readonly wide = input<boolean>(false);
  readonly closed = output<void>();
}
