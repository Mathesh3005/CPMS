import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagination">
      <p class="pagination-summary">
        @if (totalElements() === 0) {
          No results
        } @else {
          Showing {{ start() }}–{{ end() }} of {{ totalElements() }}
        }
      </p>
      <div class="pagination-controls">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          [disabled]="page() <= 0"
          (click)="go(page() - 1)"
        >
          ← Prev
        </button>
        <span class="pagination-page">Page {{ displayPage() }} of {{ displayTotal() }}</span>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          [disabled]="page() >= totalPages() - 1"
          (click)="go(page() + 1)"
        >
          Next →
        </button>
      </div>
    </div>
  `,
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalElements = input.required<number>();
  readonly pageSize = input<number>(20);
  readonly pageChange = output<number>();

  readonly displayPage = computed(() => (this.totalPages() === 0 ? 0 : this.page() + 1));
  readonly displayTotal = computed(() => this.totalPages());
  readonly start = computed(() =>
    this.totalElements() === 0 ? 0 : this.page() * this.pageSize() + 1,
  );
  readonly end = computed(() =>
    Math.min(this.totalElements(), (this.page() + 1) * this.pageSize()),
  );

  go(page: number): void {
    if (page < 0 || page >= this.totalPages() || page === this.page()) {
      return;
    }
    this.pageChange.emit(page);
  }
}
