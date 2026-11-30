import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, firstValueFrom } from 'rxjs';
import {
  PageResponse,
  ProjectResponse,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskPriority,
  TaskResponse,
  TaskStatus,
} from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { TaskService } from '../../core/services/task.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, humanize, shortId } from '../../shared/utils/format.util';
import { TaskFormComponent } from './task-form.component';

@Component({
  selector: 'app-task-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    TaskFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Execution"
      title="Tasks"
      subtitle="Task visibility follows project access. Employees see tasks in projects they belong to."
    >
      @if (canCreate()) {
        <button type="button" class="btn btn-primary" (click)="openCreate()">＋ New task</button>
      }
    </app-page-header>

    <form class="filter-bar" [formGroup]="filter">
      <div class="field search-field">
        <label for="taskSearch">Search</label>
        <input id="taskSearch" formControlName="q" placeholder="Task title" />
      </div>
      <div class="field">
        <label for="taskProjectFilter">Project</label>
        <select id="taskProjectFilter" formControlName="projectId">
          <option value="">All accessible projects</option>
          @for (project of projects(); track project.id) {
            <option [value]="project.id">{{ project.name }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="taskStatusFilter">Status</label>
        <select id="taskStatusFilter" formControlName="status">
          <option value="">All statuses</option>
          @for (status of statuses; track status) {
            <option [value]="status">{{ humanize(status) }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="taskPriorityFilter">Priority</label>
        <select id="taskPriorityFilter" formControlName="priority">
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
          <div class="skeleton line" style="width: 45%;"></div>
          <div class="skeleton line" style="width: 70%;"></div>
          <div class="skeleton line" style="width: 35%;"></div>
        </div>
      } @else if (data() && data()!.content.length === 0) {
        <app-empty-state
          icon="✓"
          title="No tasks found"
          message="Adjust the filters, or create a task if you manage a project."
        />
      } @else if (data(); as page) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Due</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (task of page.content; track task.id) {
                <tr class="clickable" (click)="open(task)">
                  <td>
                    <div class="cell-title">{{ task.title }}</div>
                    <div class="cell-sub">Project {{ shortId(task.projectId) }}</div>
                  </td>
                  <td><app-status-badge [value]="task.status"></app-status-badge></td>
                  <td><app-status-badge [value]="task.priority"></app-status-badge></td>
                  <td class="mono muted" [title]="task.assigneeId ?? 'Unassigned'">
                    {{ task.assigneeId ? shortId(task.assigneeId) : 'Unassigned' }}
                  </td>
                  <td [class.danger-text]="task.overdue">
                    {{ formatDate(task.dueDate) }}
                    @if (task.overdue) {
                      <span class="small"> · overdue</span>
                    }
                  </td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm" (click)="$event.stopPropagation(); open(task)">View</button>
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
      <app-task-form
        [initialProjectId]="filter.controls.projectId.value"
        (saved)="onSaved($event)"
        (closed)="showForm.set(false)"
      ></app-task-form>
    }
  `,
})
export class TaskListPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly data = signal<PageResponse<TaskResponse> | null>(null);
  readonly projects = signal<ProjectResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly page = signal(0);
  readonly size = 20;
  readonly showForm = signal(false);
  readonly statuses = TASK_STATUSES;
  readonly priorities = TASK_PRIORITIES;
  readonly canCreate = computed(
    () => this.session.role() === 'ADMIN' || this.session.role() === 'PROJECT_MANAGER',
  );

  protected readonly humanize = humanize;
  protected readonly formatDate = formatDate;
  protected readonly shortId = shortId;

  readonly filter = this.fb.nonNullable.group({
    q: [''],
    projectId: [''],
    status: [''],
    priority: [''],
  });

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const initialQuery = query.get('q');
    const initialProject = query.get('projectId');
    this.filter.patchValue({
      q: initialQuery ?? '',
      projectId: initialProject ?? '',
    });
    if (query.get('create') === '1' && this.canCreate()) {
      this.showForm.set(true);
    }
    this.filter.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(0);
        this.load();
      });
    void this.loadProjects();
    this.load();
  }

  async loadProjects(): Promise<void> {
    try {
      const projects = await firstValueFrom(
        collectAllPages((page) => this.projectService.search({ page, size: 100 })),
      );
      this.projects.set(projects.items);
    } catch {
      this.projects.set([]);
    }
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const value = this.filter.getRawValue();
    this.taskService
      .search({
        q: value.q.trim() || undefined,
        projectId: value.projectId || undefined,
        status: value.status ? (value.status as TaskStatus) : undefined,
        priority: value.priority ? (value.priority as TaskPriority) : undefined,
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
          this.error.set(apiErrorMessage(error, 'Could not load tasks.'));
        },
      });
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  open(task: TaskResponse): void {
    void this.router.navigate(['/tasks', task.id]);
  }

  openCreate(): void {
    this.showForm.set(true);
  }

  onSaved(task: TaskResponse): void {
    this.showForm.set(false);
    void this.router.navigate(['/tasks', task.id]);
  }
}
