import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { humanize } from '../utils/format.util';

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'status-badge status-' + tone()">{{ label() }}</span>`,
})
export class StatusBadgeComponent {
  readonly value = input.required<string>();
  readonly label = computed(() => humanize(this.value()));
  readonly tone = computed(() => this.value().toLowerCase().replace(/_/g, '-'));
}
