import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ActivityLogResponse } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from './empty-state.component';
import { formatDateTime, humanize, shortId, timeAgo, toIsoValue } from '../utils/format.util';

@Component({
  selector: 'app-activity-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent],
  template: `
    @if (activities().length === 0) {
      <app-empty-state
        icon="◒"
        title="No activity yet"
        message="Activity appears here as projects, tasks and memberships change."
      />
    } @else {
      <ol class="timeline">
        @for (activity of activities(); track activity.id) {
          <li class="timeline-item">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-content">
              <p class="timeline-title">
                <b>{{ actorLabel(activity) }}</b> {{ humanize(activity.action) }}
              </p>
              <p class="timeline-meta">
                {{ humanize(activity.targetType) }}
                @if (activity.targetId) {
                  · {{ shortId(activity.targetId) }}
                }
                · <span [title]="formatDateTime(activity.createdAt)">{{ timeAgo(activity.createdAt) }}</span>
              </p>
              @for (detail of details(activity); track detail) {
                <p class="timeline-detail">{{ detail }}</p>
              }
            </div>
          </li>
        }
      </ol>
    }
  `,
})
export class ActivityTimelineComponent {
  private readonly session = inject(SessionService);
  readonly activities = input.required<ActivityLogResponse[]>();

  protected readonly humanize = humanize;
  protected readonly shortId = shortId;
  protected readonly formatDateTime = formatDateTime;
  protected readonly timeAgo = timeAgo;

  actorLabel(activity: ActivityLogResponse): string {
    if (!activity.actorUserId) {
      return 'System';
    }
    if (activity.actorUserId === this.session.user()?.id) {
      return 'You';
    }
    return `User ${shortId(activity.actorUserId)}`;
  }

  details(activity: ActivityLogResponse): string[] {
    const lines: string[] = [];
    const oldValues = activity.oldValues ?? null;
    const newValues = activity.newValues ?? null;
    if (newValues) {
      for (const key of Object.keys(newValues)) {
        const next = toIsoValue(newValues[key]);
        const previous = oldValues ? toIsoValue(oldValues[key]) : undefined;
        if (previous !== undefined && previous !== '—' && previous !== next) {
          lines.push(`${humanize(key)}: ${previous} → ${next}`);
        } else if (previous === undefined) {
          lines.push(`${humanize(key)}: ${next}`);
        }
      }
    }
    if (oldValues) {
      for (const key of Object.keys(oldValues)) {
        if (!newValues || !(key in newValues)) {
          lines.push(`${humanize(key)}: removed`);
        }
      }
    }
    return lines.slice(0, 4);
  }
}
