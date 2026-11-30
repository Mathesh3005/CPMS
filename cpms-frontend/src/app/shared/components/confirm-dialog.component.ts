import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../../core/services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'confirm.respond(false)',
  },
  template: `
    @if (confirm.current(); as state) {
      <div class="modal-backdrop" (click)="confirm.respond(false)">
        <section
          class="modal confirm-modal"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-label]="state.title"
          (click)="$event.stopPropagation()"
        >
          <header class="modal-head">
            <div>
              <h2>{{ state.title }}</h2>
              <p>{{ state.message }}</p>
            </div>
          </header>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" (click)="confirm.respond(false)">
              {{ state.cancelLabel || 'Cancel' }}
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-danger]="state.tone === 'danger'"
              [class.btn-primary]="state.tone !== 'danger'"
              (click)="confirm.respond(true)"
            >
              {{ state.confirmLabel || 'Confirm' }}
            </button>
          </div>
        </section>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly confirm = inject(ConfirmService);
}
