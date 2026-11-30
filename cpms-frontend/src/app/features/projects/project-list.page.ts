import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  PageResponse,
  ProjectPriority,
  ProjectResponse,
  ProjectStatus,
} from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, humanize, shortId } from '../../shared/utils/format.util';
import { ProjectFormComponent } from './project-form.component';

@Component({
  selector: 'app-project-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    ProjectFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Delivery"
      title="Projects"
      subtitle="Projects are role-scoped by the API. Archived projects are excluded from this list."
    >
      @if (canCreate()) {
        <button type="button" class="btn btn-primary" (click)="openCreate()">＋ New project</button>
      }
    </app-page-header>

    <form class="filter-bar" [formGroup]="filter">
      <div class="field search-field">
        <label for="projectSearch">Search</label>
        <input id="projectSearch" formControlName="q" placeholder="Name, code or description" />
      </div>
      <div class="field">
        <label for="projectStatusFilter">Status</label>
        <select id="projectStatusFilter" formControlName="status">
          <option value="">All statuses</option>
          @for (status of statuses; track status) {
            <option [value]="status">{{ humanize(status) }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="projectPriorityFilter">Priority</label>
        <select id="projectPriorityFilter" formControlName="priority">
          <option value="">All priorities</option>
          @for (priority of priorities; track priority) {
            <option [value]="priority">{{ humanize(priority) }}</option>
          }
        </select>
      </div>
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
        <app-empty-state
          icon="◈"
          title="No projects found"
          message="Try adjusting the filters, or create a project if your role allows it."
        />
      } @else if (data(); as page) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Manager</th>
                <th>Target</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (project of page.content; track project.id) {
                <tr class="clickable" (click)="open(project)">
                  <td>
                    <div class="cell-title">{{ project.name }}</div>
                    <div class="cell-sub">{{ project.projectCode }}</div>
                  </td>
                  <td><app-status-badge [value]="project.status"></app-status-badge></td>
                  <td><app-status-badge [value]="project.priority"></app-status-badge></td>
                  <td class="mono muted" [title]="project.managerId">{{ shortId(project.managerId) }}</td>
                  <td class="muted">{{ formatDate(project.endDate) }}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm" (click)="$event.stopPropagation(); open(project)">
                        View
                      </button>
                      @if (canManage(project)) {
                        <button type="button" class="btn btn-sm" (click)="$event.stopPropagation(); openEdit(project)">
                          Edit
                        </button>
                      }
                    </div>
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
      <app-project-form [project]="editing()" (saved)="onSaved()" (closed)="showForm.set(false)"></app-project-form>
    }
  `,
})
export class ProjectListPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly projectService = inject(ProjectService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly data = signal<PageResponse<ProjectResponse> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly page = signal(0);
  readonly size = 20;
  readonly showForm = signal(false);
  readonly editing = signal<ProjectResponse | null>(null);
  readonly statuses = PROJECT_STATUSES;
  readonly priorities = PROJECT_PRIORITIES;
  readonly canCreate = computed(
    () => this.session.role() === 'ADMIN' || this.session.role() === 'PROJECT_MANAGER',
  );

  protected readonly humanize = humanize;
  protected readonly formatDate = formatDate;
  protected readonly shortId = shortId;

  readonly filter = this.fb.nonNullable.group({
    q: [''],
    status: [''],
    priority: [''],
  });

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const initialQuery = query.get('q');
    if (initialQuery) {
      this.filter.patchValue({ q: initialQuery });
    }
    if (query.get('create') === '1' && this.canCreate()) {
      this.showForm.set(true);
    }
    this.filter.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(0);
        this.load();
      });
    this.load();
  }

  canManage(project: ProjectResponse): boolean {
    const role = this.session.role();
    return role === 'ADMIN' || (role === 'PROJECT_MANAGER' && project.managerId === this.session.user()?.id);
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const value = this.filter.getRawValue();
    this.projectService
      .search({
        q: value.q.trim() || undefined,
        status: value.status ? (value.status as ProjectStatus) : undefined,
        priority: value.priority ? (value.priority as ProjectPriority) : undefined,
        page: this.page(),
        size: this.size,
      })
      .subscribe({
        next: (page) => {
          this.data.set(page);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.data.set(null);
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, 'Could not load projects.'));
        },
      });
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  open(project: ProjectResponse): void {
    void this.router.navigate(['/projects', project.id]);
  }

  openCreate(): void {
    this.editing.set(null);
    this.showForm.set(true);
  }

  openEdit(project: ProjectResponse): void {
    this.editing.set(project);
    this.showForm.set(true);
  }

  onSaved(): void {
    this.showForm.set(false);
    this.editing.set(null);
    this.load();
  }
}
