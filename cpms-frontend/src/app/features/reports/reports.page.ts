import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  ProjectResponse,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskResponse,
} from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDateTime, humanize, percent } from '../../shared/utils/format.util';

interface DistributionRow {
  key: string;
  count: number;
  percent: number;
}

interface ProjectReportRow {
  project: ProjectResponse;
  taskCount: number;
  completed: number;
  overdue: number;
  completion: number;
}

@Component({
  selector: 'app-reports-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageHeaderComponent, StatusBadgeComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Insights"
      title="Reports"
      subtitle="Computed from real, accessible project and task data. No backend report endpoint exists, so aggregates are derived client-side."
    >
      <button type="button" class="btn" [disabled]="loading()" (click)="load()">Refresh</button>
    </app-page-header>

    @if (projectsError()) {
      <div class="alert alert-warn" style="margin-bottom: 10px;">
        <span aria-hidden="true">!</span>
        <span class="grow">Projects could not be loaded: {{ projectsError() }}</span>
      </div>
    }
    @if (tasksError()) {
      <div class="alert alert-warn" style="margin-bottom: 10px;">
        <span aria-hidden="true">!</span>
        <span class="grow">Tasks could not be fully loaded: {{ tasksError() }}</span>
      </div>
    }

    @if (loading()) {
      <div class="card card-pad">
        <div class="skeleton line" style="width: 30%;"></div>
        <div class="skeleton line" style="width: 65%;"></div>
        <div class="skeleton line" style="width: 45%;"></div>
      </div>
    } @else if (projects().length === 0 && tasks().length === 0) {
      <div class="card card-pad">
        <app-empty-state
          icon="▤"
          title="Nothing to report yet"
          message="Once accessible projects and tasks exist, derived reports will appear here."
        />
      </div>
    } @else {
      <div class="grid-2" style="margin-bottom: 16px;">
        <section class="card card-pad">
          <div class="row-between">
            <h3 style="margin: 0;">Portfolio</h3>
            <span class="chip">{{ projects().length }} projects</span>
          </div>
          <div class="metric-grid" style="margin-top: 14px;">
            <div class="metric">
              <span class="metric-value">{{ activeProjects() }}</span>
              <span class="metric-label">Active</span>
            </div>
            <div class="metric">
              <span class="metric-value">{{ completedProjects() }}</span>
              <span class="metric-label">Completed</span>
            </div>
            <div class="metric">
              <span class="metric-value">{{ onHoldProjects() }}</span>
              <span class="metric-label">On hold</span>
            </div>
            <div class="metric">
              <span class="metric-value">{{ planningProjects() }}</span>
              <span class="metric-label">Planning</span>
            </div>
          </div>
        </section>

        <section class="card card-pad">
          <div class="row-between">
            <h3 style="margin: 0;">Execution</h3>
            <span class="chip">{{ tasks().length }} tasks</span>
          </div>
          <div class="metric-grid" style="margin-top: 14px;">
            <div class="metric">
              <span class="metric-value">{{ completedTasks() }}</span>
              <span class="metric-label">Completed</span>
            </div>
            <div class="metric">
              <span class="metric-value">{{ inProgressTasks() }}</span>
              <span class="metric-label">In progress</span>
            </div>
            <div class="metric">
              <span class="metric-value danger-text">{{ overdueTasks() }}</span>
              <span class="metric-label">Overdue</span>
            </div>
            <div class="metric">
              <span class="metric-value">{{ taskCompletion() }}%</span>
              <span class="metric-label">Completion</span>
            </div>
          </div>
        </section>
      </div>

      <div class="grid-2" style="margin-bottom: 16px;">
        <section class="card card-pad">
          <h3>Project status</h3>
          <div class="distribution">
            @for (row of projectStatusRows(); track row.key) {
              <div class="distribution-item">
                <span class="distribution-label">{{ humanize(row.key) }}</span>
                <span class="distribution-track">
                  <span class="distribution-fill" [style.width.%]="row.percent"></span>
                </span>
                <span class="distribution-value">{{ row.count }}</span>
              </div>
            }
          </div>
        </section>

        <section class="card card-pad">
          <h3>Task status</h3>
          <div class="distribution">
            @for (row of taskStatusRows(); track row.key) {
              <div class="distribution-item">
                <span class="distribution-label">{{ humanize(row.key) }}</span>
                <span class="distribution-track">
                  <span class="distribution-fill green" [style.width.%]="row.percent"></span>
                </span>
                <span class="distribution-value">{{ row.count }}</span>
              </div>
            }
          </div>
        </section>
      </div>

      <div class="grid-2" style="margin-bottom: 16px;">
        <section class="card card-pad">
          <h3>Project priority</h3>
          <div class="distribution">
            @for (row of projectPriorityRows(); track row.key) {
              <div class="distribution-item">
                <span class="distribution-label">{{ humanize(row.key) }}</span>
                <span class="distribution-track">
                  <span class="distribution-fill amber" [style.width.%]="row.percent"></span>
                </span>
                <span class="distribution-value">{{ row.count }}</span>
              </div>
            }
          </div>
        </section>

        <section class="card card-pad">
          <h3>Task priority</h3>
          <div class="distribution">
            @for (row of taskPriorityRows(); track row.key) {
              <div class="distribution-item">
                <span class="distribution-label">{{ humanize(row.key) }}</span>
                <span class="distribution-track">
                  <span class="distribution-fill red" [style.width.%]="row.percent"></span>
                </span>
                <span class="distribution-value">{{ row.count }}</span>
              </div>
            }
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card-pad" style="padding-bottom: 0;">
          <div class="row-between">
            <h3 style="margin: 0;">Per-project execution</h3>
            <span class="muted small">Generated {{ formatDateTime(generatedAt()) }}</span>
          </div>
        </div>
        @if (projectRows().length === 0) {
          <app-empty-state icon="◈" title="No projects" message="No accessible projects to summarize." />
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Tasks</th>
                  <th>Completed</th>
                  <th>Overdue</th>
                  <th>Completion</th>
                </tr>
              </thead>
              <tbody>
                @for (row of projectRows(); track row.project.id) {
                  <tr>
                    <td>
                      <a [routerLink]="['/projects', row.project.id]" class="cell-title">{{ row.project.name }}</a>
                      <div class="cell-sub">{{ row.project.projectCode }}</div>
                    </td>
                    <td><app-status-badge [value]="row.project.status"></app-status-badge></td>
                    <td>{{ row.taskCount }}</td>
                    <td>{{ row.completed }}</td>
                    <td [class.danger-text]="row.overdue > 0">{{ row.overdue }}</td>
                    <td>
                      <div class="row" style="gap: 8px;">
                        <span class="distribution-track" style="width: 80px;">
                          <span class="distribution-fill green" [style.width.%]="row.completion"></span>
                        </span>
                        <span>{{ row.completion }}%</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `,
})
export class ReportsPage implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);

  readonly projects = signal<ProjectResponse[]>([]);
  readonly tasks = signal<TaskResponse[]>([]);
  readonly loading = signal(true);
  readonly projectsError = signal('');
  readonly tasksError = signal('');
  readonly generatedAt = signal<string | null>(null);

  readonly activeProjects = computed(() => this.projects().filter((project) => project.status === 'ACTIVE').length);
  readonly completedProjects = computed(
    () => this.projects().filter((project) => project.status === 'COMPLETED').length,
  );
  readonly onHoldProjects = computed(
    () => this.projects().filter((project) => project.status === 'ON_HOLD').length,
  );
  readonly planningProjects = computed(
    () => this.projects().filter((project) => project.status === 'PLANNING').length,
  );
  readonly completedTasks = computed(() => this.tasks().filter((task) => task.status === 'COMPLETED').length);
  readonly inProgressTasks = computed(
    () => this.tasks().filter((task) => task.status === 'IN_PROGRESS').length,
  );
  readonly overdueTasks = computed(() => this.tasks().filter((task) => task.overdue).length);
  readonly taskCompletion = computed(() => percent(this.completedTasks(), this.tasks().length));
  readonly projectStatusRows = computed(() =>
    this.distribute(PROJECT_STATUSES, this.projects(), (project) => project.status),
  );
  readonly projectPriorityRows = computed(() =>
    this.distribute(PROJECT_PRIORITIES, this.projects(), (project) => project.priority),
  );
  readonly taskStatusRows = computed(() => this.distribute(TASK_STATUSES, this.tasks(), (task) => task.status));
  readonly taskPriorityRows = computed(() =>
    this.distribute(TASK_PRIORITIES, this.tasks(), (task) => task.priority),
  );
  readonly projectRows = computed<ProjectReportRow[]>(() =>
    this.projects().map((project) => {
      const projectTasks = this.tasks().filter((task) => task.projectId === project.id);
      const completed = projectTasks.filter((task) => task.status === 'COMPLETED').length;
      return {
        project,
        taskCount: projectTasks.length,
        completed,
        overdue: projectTasks.filter((task) => task.overdue).length,
        completion: percent(completed, projectTasks.length),
      };
    }),
  );

  protected readonly humanize = humanize;
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.projectsError.set('');
    this.tasksError.set('');
    const [projects, tasks] = await Promise.allSettled([
      firstValueFrom(collectAllPages((page) => this.projectService.search({ page, size: 100 }))),
      firstValueFrom(collectAllPages((page) => this.taskService.search({ page, size: 100 }))),
    ]);
    if (projects.status === 'fulfilled') {
      this.projects.set(projects.value.items);
    } else {
      this.projects.set([]);
      this.projectsError.set(apiErrorMessage(projects.reason, 'Request failed.'));
    }
    if (tasks.status === 'fulfilled') {
      this.tasks.set(tasks.value.items);
    } else {
      this.tasks.set([]);
      this.tasksError.set(apiErrorMessage(tasks.reason, 'Request failed.'));
    }
    this.generatedAt.set(new Date().toISOString());
    this.loading.set(false);
  }

  private distribute<T, K extends string>(
    keys: readonly K[],
    items: T[],
    pick: (item: T) => K,
  ): DistributionRow[] {
    const total = items.length;
    return keys.map((key) => {
      const count = items.filter((item) => pick(item) === key).length;
      return { key, count, percent: percent(count, total) };
    });
  }
}
