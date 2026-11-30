import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';

@Component({
  selector: 'app-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent],
  template: `
    <div class="card card-pad" style="max-width: 640px; margin: 40px auto;">
      <app-empty-state
        icon="?"
        title="Page not found"
        message="The page you requested does not exist or is no longer available."
      >
        <a class="btn btn-primary" routerLink="/dashboard">Back to dashboard</a>
      </app-empty-state>
    </div>
  `,
})
export class NotFoundPage {}
