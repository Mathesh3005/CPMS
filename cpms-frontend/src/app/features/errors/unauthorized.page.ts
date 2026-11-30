import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';

@Component({
  selector: 'app-unauthorized-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent],
  template: `
    <div class="card card-pad" style="max-width: 640px; margin: 40px auto;">
      <app-empty-state
        icon="⊘"
        title="Access denied"
        message="Your role does not have access to this area. The backend remains the source of truth for authorization."
      >
        <a class="btn btn-primary" routerLink="/dashboard">Back to dashboard</a>
      </app-empty-state>
    </div>
  `,
})
export class UnauthorizedPage {}
