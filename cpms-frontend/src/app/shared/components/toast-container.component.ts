import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="false">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'toast toast-' + toast.tone" role="status">
          <span class="toast-icon" aria-hidden="true">
            {{ toast.tone === 'success' ? '✓' : toast.tone === 'error' ? '!' : 'i' }}
          </span>
          <p>{{ toast.message }}</p>
          <button type="button" class="toast-close" aria-label="Dismiss" (click)="toasts.dismiss(toast.id)">
            ×
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toasts = inject(ToastService);
}
