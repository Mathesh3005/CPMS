import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { PageResponse, TeamResponse } from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { ConfirmService } from '../../core/services/confirm.service';
import { SessionService } from '../../core/services/session.service';
import { TeamService } from '../../core/services/team.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate } from '../../shared/utils/format.util';
import { TeamFormComponent } from './team-form.component';

@Component({
  selector: 'app-team-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    TeamFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Organization"
      title="Teams"
      subtitle="Teams group employees and can be assigned to projects. Team administration is restricted to administrators."
    >
      @if (canManage()) {
        <button type="button" class="btn btn-primary" (click)="openCreate()">＋ New team</button>
      }
    </app-page-header>

    <form class="filter-bar" [formGroup]="filter">
      <div class="field search-field">
        <label for="teamSearch">Search</label>
        <input id="teamSearch" formControlName="q" placeholder="Team name or description" />
      </div>
      @if (canManage()) {
        <div class="field">
          <label for="teamActive">Status</label>
          <select id="teamActive" formControlName="active">
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      }
    </form>

    @if (error()) {
      <div class="alert alert-error" style="margin-bottom: 14px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ error() }}</span>
        <button type="button" class="btn btn-sm" (click)="load()">Retry</button>
      </div>
    }

    <section class="card">
      @if (loading()) {
        <div class="card-pad">
          <div class="skeleton line" style="width: 40%;"></div>
          <div class="skeleton line" style="width: 70%;"></div>
          <div class="skeleton line" style="width: 55%;"></div>
        </div>
      } @else if (data() && data()!.content.length === 0) {
        <app-empty-state icon="◉" title="No teams found" message="Try a different search or status filter." />
      } @else if (data(); as page) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Team</th>
                <th>Description</th>
                <th>Status</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (team of page.content; track team.id) {
                <tr class="clickable" (click)="open(team)">
                  <td><div class="cell-title">{{ team.name }}</div></td>
                  <td class="muted">{{ team.description || '—' }}</td>
                  <td><app-status-badge [value]="team.active ? 'ACTIVE' : 'INACTIVE'"></app-status-badge></td>
                  <td class="muted">{{ formatDate(team.createdAt) }}</td>
                  <td>
                    @if (canManage()) {
                      <div class="row-actions">
                        <button type="button" class="btn btn-sm" (click)="$event.stopPropagation(); openEdit(team)">
                          Edit
                        </button>
                        @if (team.active) {
                          <button type="button" class="btn btn-sm" (click)="$event.stopPropagation(); deactivate(team)">
                            Deactivate
                          </button>
                        }
                      </div>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [page]="page.page"
          [totalPages]="page.totalPages"
          [totalElements]="page.totalElements"
          [pageSize]="page.size"
          (pageChange)="onPageChange($event)"
        ></app-pagination>
      }
    </section>

    @if (showForm()) {
      <app-team-form [team]="editing()" (saved)="onSaved()" (closed)="showForm.set(false)"></app-team-form>
    }
  `,
})
export class TeamListPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly teamService = inject(TeamService);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly data = signal<PageResponse<TeamResponse> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly page = signal(0);
  readonly size = 20;
  readonly showForm = signal(false);
  readonly editing = signal<TeamResponse | null>(null);
  readonly canManage = computed(() => this.session.role() === 'ADMIN');

  protected readonly formatDate = formatDate;

  readonly filter = this.fb.nonNullable.group({
    q: [''],
    active: [''],
  });

  ngOnInit(): void {
    this.filter.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(0);
        this.load();
      });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const value = this.filter.getRawValue();
    const active = this.canManage()
      ? value.active === ''
        ? undefined
        : value.active === 'true'
      : undefined;
    this.teamService
      .search({ q: value.q.trim() || undefined, active, page: this.page(), size: this.size })
      .subscribe({
        next: (page) => {
          this.data.set(page);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.data.set(null);
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, 'Could not load teams.'));
        },
      });
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  open(team: TeamResponse): void {
    void this.router.navigate(['/teams', team.id]);
  }

  openCreate(): void {
    this.editing.set(null);
    this.showForm.set(true);
  }

  openEdit(team: TeamResponse): void {
    this.editing.set(team);
    this.showForm.set(true);
  }

  onSaved(): void {
    this.showForm.set(false);
    this.editing.set(null);
    this.load();
  }

  async deactivate(team: TeamResponse): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Deactivate team',
      message: `Deactivate ${team.name}? Inactive teams cannot receive members or be assigned to projects.`,
      confirmLabel: 'Deactivate',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.teamService.deactivate(team.id).subscribe({
      next: () => {
        this.toasts.success('Team deactivated.');
        this.load();
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not deactivate team.')),
    });
  }
}
