import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ActivityLogResponse,
  NotificationResponse,
  PROJECT_STATUSES,
  ProjectResponse,
  ProjectStatus,
  TASK_STATUSES,
  TaskStatus,
} from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { TaskService } from '../../core/services/task.service';
import { TeamService } from '../../core/services/team.service';
import { ActivityTimelineComponent } from '../../shared/components/activity-timeline.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, humanize, percent, timeAgo } from '../../shared/utils/format.util';

@Component({
  selector: 'app-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    ActivityTimelineComponent,
    EmptyStateComponent,
  ],
  template: `
    <app-page-header eyebrow="Overview" [title]="greeting()" subtitle="Here is how your workspace is moving today.">
      <button type="button" class="btn btn-ghost" [disabled]="loading()" (click)="load()">↻ Refresh</button>
      @if (canWriteProjects()) {
        <a class="btn btn-primary" routerLink="/projects" [queryParams]="{ create: '1' }">＋ New project</a>
      }
    </app-page-header>

    @if (error()) {
      <div class="alert alert-error" role="alert" style="margin-bottom: 16px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ error() }}</span>
        <button type="button" class="btn btn-sm" (click)="load()">Retry</button>
      </div>
    }

    @if (loading()) {
      <div class="skeleton-grid" style="margin-bottom: 16px;">
        @for (item of [1, 2, 3, 4]; track item) {
          <div class="skeleton"></div>
        }
      </div>
      <div class="grid-2">
        <div class="skeleton card-block"></div>
        <div class="skeleton card-block"></div>
      </div>
    } @else {
      <section class="metric-grid">
        @if (employeeTotal() !== null) {
          <article class="metric-card">
            <span class="metric-icon violet">♙</span>
            <div>
              <p>Total employees</p>
              <h2>{{ employeeTotal() }} <small>accessible</small></h2>
            </div>
          </article>
        }
        <article class="metric-card">
          <span class="metric-icon">◉</span>
          <div>
            <p>Total teams</p>
            <h2>{{ teamTotal() ?? '—' }} <small>{{ teamTotal() === null ? 'unavailable' : 'teams' }}</small></h2>
          </div>
        </article>
        <article class="metric-card">
          <span class="metric-icon">◈</span>
          <div>
            <p>Projects</p>
            <h2>{{ projectTotal() }} <small>{{ activeProjects() }} active</small></h2>
          </div>
        </article>
        <article class="metric-card">
          <span class="metric-icon amber">✓</span>
          <div>
            <p>Open tasks</p>
            <h2>{{ openTasks() }} <small>{{ overdue() }} overdue</small></h2>
          </div>
        </article>
        <article class="metric-card">
          <span class="metric-icon green">◒</span>
          <div>
            <p>Completion rate</p>
            <h2>{{ completionRate() }}% <small>{{ completed() }} done</small></h2>
          </div>
        </article>
        <article class="metric-card">
          <span class="metric-icon red">♧</span>
          <div>
            <p>Unread notifications</p>
            <h2>{{ notifications.unread() }}</h2>
          </div>
        </article>
      </section>

      @if (!projectsComplete() || !tasksComplete()) {
        <div class="alert alert-warn" style="margin-bottom: 16px;">
          <span aria-hidden="true">i</span>
          <span>
            Some aggregates were calculated from the first pages of results. Totals shown reflect
            the records retrieved from the API, not a server-side aggregate.
          </span>
        </div>
      }

      <div class="grid-2">
        <section class="card card-pad">
          <div class="panel-head">
            <div>
              <h2>Project pulse</h2>
              <p>Recently created projects visible to your role</p>
            </div>
            <a class="btn-link" routerLink="/projects">View all →</a>
          </div>
          @if (projects().length === 0) {
            <app-empty-state
              icon="◈"
              title="No accessible projects"
              message="Projects assigned to you will appear here."
            />
          } @else {
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Target</th>
                  </tr>
                </thead>
                <tbody>
                  @for (project of projects(); track project.id) {
                    <tr class="clickable" [routerLink]="['/projects', project.id]">
                      <td>
                        <div class="cell-title">{{ project.name }}</div>
                        <div class="cell-sub">{{ project.projectCode }}</div>
                      </td>
                      <td><app-status-badge [value]="project.status"></app-status-badge></td>
                      <td><app-status-badge [value]="project.priority"></app-status-badge></td>
                      <td class="muted">{{ formatDate(project.endDate) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <section class="card card-pad">
          <div class="panel-head">
            <div>
              <h2>Recent activity</h2>
              <p>
                @if (activityProject(); as project) {
                  Latest updates in {{ project.name }}
                } @else {
                  Latest project updates
                }
              </p>
            </div>
            <a class="btn-link" routerLink="/activity">View all →</a>
          </div>
          <app-activity-timeline [activities]="activities()"></app-activity-timeline>
        </section>
      </div>

      <div class="grid-3">
        <section class="card card-pad">
          <div class="panel-head">
            <div>
              <h2>Project status</h2>
              <p>{{ projectTotal() }} accessible projects</p>
            </div>
          </div>
          @if (projectTotal() === 0) {
            <p class="muted small">No project data.</p>
          } @else {
            <div class="distribution">
              @for (entry of projectStatusList(); track entry.status) {
                <div class="distribution-item">
                  <span class="distribution-label">{{ humanize(entry.status) }}</span>
                  <span class="distribution-track">
                    <span
                      class="distribution-fill"
                      [class.green]="entry.status === 'COMPLETED'"
                      [class.amber]="entry.status === 'ON_HOLD'"
                      [style.width.%]="barWidth(entry.count, projectTotal())"
                    ></span>
                  </span>
                  <span class="distribution-value">{{ entry.count }}</span>
                </div>
              }
            </div>
          }
        </section>

        <section class="card card-pad">
          <div class="panel-head">
            <div>
              <h2>Task status</h2>
              <p>{{ totalTasks() }} accessible tasks</p>
            </div>
          </div>
          @if (totalTasks() === 0) {
            <p class="muted small">No task data.</p>
          } @else {
            <div class="distribution">
              @for (entry of taskStatusList(); track entry.status) {
                <div class="distribution-item">
                  <span class="distribution-label">{{ humanize(entry.status) }}</span>
                  <span class="distribution-track">
                    <span
                      class="distribution-fill"
                      [class.green]="entry.status === 'COMPLETED'"
                      [class.amber]="entry.status === 'IN_REVIEW'"
                      [style.width.%]="barWidth(entry.count, totalTasks())"
                    ></span>
                  </span>
                  <span class="distribution-value">{{ entry.count }}</span>
                </div>
              }
            </div>
          }
        </section>

        <section class="card card-pad">
          <div class="panel-head">
            <div>
              <h2>Notifications</h2>
              <p>Most recent updates</p>
            </div>
            <a class="btn-link" routerLink="/notifications">View all →</a>
          </div>
          @if (recentNotifications().length === 0) {
            <app-empty-state icon="♧" title="All caught up" message="You have no notifications yet." />
          } @else {
            <div>
              @for (item of recentNotifications(); track item.id) {
                <div class="list-row">
                  <span class="notif-dot" [class.read]="item.read"></span>
                  <div class="list-main">
                    <b>{{ item.title }}</b>
                    <small>{{ item.message }}</small>
                    <small>{{ timeAgo(item.createdAt) }}</small>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      </div>
    }
  `,
})
export class DashboardPage implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  private readonly teamService = inject(TeamService);
  private readonly employeeService = inject(EmployeeService);
  private readonly activityService = inject(ActivityService);
  private readonly session = inject(SessionService);
  readonly notifications = inject(NotificationService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly employeeTotal = signal<number | null>(null);
  readonly teamTotal = signal<number | null>(null);
  readonly projectTotal = signal(0);
  readonly activeProjects = signal(0);
  readonly totalTasks = signal(0);
  readonly completed = signal(0);
  readonly overdue = signal(0);
  readonly projects = signal<ProjectResponse[]>([]);
  readonly activities = signal<ActivityLogResponse[]>([]);
  readonly activityProject = signal<ProjectResponse | null>(null);
  readonly recentNotifications = signal<NotificationResponse[]>([]);
  readonly projectCounts = signal<Record<ProjectStatus, number>>(this.emptyProjectCounts());
  readonly taskCounts = signal<Record<TaskStatus, number>>(this.emptyTaskCounts());
  readonly projectsComplete = signal(true);
  readonly tasksComplete = signal(true);

  readonly canWriteProjects = computed(
    () => this.session.role() === 'ADMIN' || this.session.role() === 'PROJECT_MANAGER',
  );
  readonly canViewEmployees = computed(
    () => this.session.role() === 'ADMIN' || this.session.role() === 'PROJECT_MANAGER',
  );
  readonly openTasks = computed(() => Math.max(0, this.totalTasks() - this.completed()));
  readonly completionRate = computed(() => percent(this.completed(), this.totalTasks()));
  readonly projectStatusList = computed(() =>
    PROJECT_STATUSES.map((status) => ({ status, count: this.projectCounts()[status] })),
  );
  readonly taskStatusList = computed(() =>
    TASK_STATUSES.map((status) => ({ status, count: this.taskCounts()[status] })),
  );
  readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const email = this.session.user()?.email ?? '';
    const name = email.includes('@') ? email.split('@')[0] : email;
    const display = name
      .split(/[._-]+/)
      .filter(Boolean)
      .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
      .join(' ');
    return display ? `${part}, ${display}` : part;
  });

  protected readonly humanize = humanize;
  protected readonly formatDate = formatDate;
  protected readonly timeAgo = timeAgo;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [projects, tasks, teamsPage, notificationsPage] = await Promise.all([
        firstValueFrom(collectAllPages((page) => this.projectService.search({ page, size: 100 }))),
        firstValueFrom(collectAllPages((page) => this.taskService.search({ page, size: 100 }))),
        firstValueFrom(this.teamService.search({ page: 0, size: 1 })).catch(() => null),
        firstValueFrom(this.notifications.list({ page: 0, size: 5 })).catch(() => null),
      ]);

      const projectCounts = this.emptyProjectCounts();
      for (const project of projects.items) {
        projectCounts[project.status] = (projectCounts[project.status] ?? 0) + 1;
      }
      const taskCounts = this.emptyTaskCounts();
      for (const task of tasks.items) {
        taskCounts[task.status] = (taskCounts[task.status] ?? 0) + 1;
      }

      this.projects.set(projects.items.slice(0, 6));
      this.projectsComplete.set(projects.complete);
      this.tasksComplete.set(tasks.complete);
      this.projectTotal.set(projects.totalElements);
      this.projectCounts.set(projectCounts);
      this.activeProjects.set(projectCounts.ACTIVE);
      this.totalTasks.set(tasks.totalElements);
      this.taskCounts.set(taskCounts);
      this.completed.set(taskCounts.COMPLETED);
      this.overdue.set(tasks.items.filter((task) => task.overdue).length);
      this.teamTotal.set(teamsPage?.totalElements ?? null);
      this.recentNotifications.set(notificationsPage?.content ?? []);

      if (this.canViewEmployees()) {
        try {
          const employees = await firstValueFrom(this.employeeService.search({ page: 0, size: 1 }));
          this.employeeTotal.set(employees.totalElements);
        } catch {
          this.employeeTotal.set(null);
        }
      } else {
        this.employeeTotal.set(null);
      }

      const firstProject = projects.items[0] ?? null;
      this.activityProject.set(firstProject);
      if (firstProject) {
        try {
          this.activities.set(await firstValueFrom(this.activityService.projectActivity(firstProject.id)));
        } catch {
          this.activities.set([]);
        }
      } else {
        this.activities.set([]);
      }

      this.notifications.fetchUnreadCount().subscribe({ error: () => undefined });
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Could not load the dashboard.'));
    } finally {
      this.loading.set(false);
    }
  }

  barWidth(count: number, total: number): number {
    return percent(count, total);
  }

  private emptyProjectCounts(): Record<ProjectStatus, number> {
    return { PLANNING: 0, ACTIVE: 0, ON_HOLD: 0, COMPLETED: 0 };
  }

  private emptyTaskCounts(): Record<TaskStatus, number> {
    return { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 };
  }
}
