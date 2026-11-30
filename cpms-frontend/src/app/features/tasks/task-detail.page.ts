import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ProjectMemberResponse,
  ProjectResponse,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskPriority,
  TaskResponse,
  TaskStatus,
} from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, formatDateTime, humanize, shortId } from '../../shared/utils/format.util';
import { TaskFormComponent } from './task-form.component';

@Component({
  selector: 'app-task-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageHeaderComponent, StatusBadgeComponent, EmptyStateComponent, TaskFormComponent],
  template: `
    <app-page-header
      eyebrow="Task"
      [title]="task()?.title ?? 'Task'"
      [subtitle]="project() ? project()!.name + ' · ' + project()!.projectCode : 'Loading task…'"
    >
      <a class="btn btn-ghost" routerLink="/tasks">← Back</a>
      @if (task() && canManageTask() && !isArchived()) {
        <button type="button" class="btn" (click)="showForm.set(true)">Edit</button>
      }
    </app-page-header>

    @if (error()) {
      <div class="alert alert-error" style="margin-bottom: 14px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ error() }}</span>
        <button type="button" class="btn btn-sm" (click)="load()">Retry</button>
      </div>
    }

    @if (loading()) {
      <div class="card card-pad">
        <div class="skeleton line" style="width: 35%;"></div>
        <div class="skeleton line" style="width: 65%;"></div>
        <div class="skeleton line" style="width: 45%;"></div>
      </div>
    } @else if (task(); as task) {
      @if (task.overdue) {
        <div class="alert alert-warn" style="margin-bottom: 14px;">
          <span aria-hidden="true">!</span>
          <span class="grow">This task is overdue. Its due date has passed and it is not completed.</span>
        </div>
      }
      @if (isArchived()) {
        <div class="alert alert-info" style="margin-bottom: 14px;">
          <span aria-hidden="true">i</span>
          <span class="grow">The project is archived, so this task is read-only.</span>
        </div>
      }

      <div class="detail-grid">
        <section class="card detail-card">
          <div class="row" style="gap: 8px; flex-wrap: wrap;">
            <app-status-badge [value]="task.status"></app-status-badge>
            <app-status-badge [value]="task.priority"></app-status-badge>
            @if (task.overdue) {
              <span class="chip danger">Overdue</span>
            }
          </div>

          <p style="margin-top: 16px; line-height: 1.65; color: #4d5667;">
            {{ task.description || 'No description provided for this task.' }}
          </p>

          <dl class="kv">
            <div>
              <dt>Project</dt>
              <dd>
                @if (project()) {
                  <a [routerLink]="['/projects', task.projectId]">{{ project()!.name }}</a>
                } @else {
                  <span class="mono">{{ shortId(task.projectId) }}</span>
                }
              </dd>
            </div>
            <div><dt>Assignee</dt><dd>{{ assigneeLabel() }}</dd></div>
            <div><dt>Start date</dt><dd>{{ formatDate(task.startDate) }}</dd></div>
            <div><dt>Due date</dt><dd [class.danger-text]="task.overdue">{{ formatDate(task.dueDate) }}</dd></div>
            <div><dt>Created</dt><dd>{{ formatDateTime(task.createdAt) }}</dd></div>
            <div><dt>Last updated</dt><dd>{{ formatDateTime(task.updatedAt) }}</dd></div>
            @if (task.completedAt) {
              <div><dt>Completed</dt><dd>{{ formatDateTime(task.completedAt) }}</dd></div>
            }
          </dl>
        </section>

        <aside class="stack">
          <section class="card detail-card">
            <h3>Status</h3>
            @if (canManageTask() && !isArchived()) {
              <div class="field" style="margin-bottom: 10px;">
                <label for="taskStatusSelect">Task status</label>
                <select
                  id="taskStatusSelect"
                  [value]="task.status"
                  [disabled]="savingStatus()"
                  (change)="changeStatus(readValue($event))"
                >
                  @for (status of statuses; track status) {
                    <option [value]="status">{{ humanize(status) }}</option>
                  }
                </select>
              </div>
            } @else {
              <p class="muted small">Only administrators and the owning project manager can move tasks.</p>
            }
          </section>

          <section class="card detail-card">
            <h3>Priority</h3>
            @if (canManageTask() && !isArchived()) {
              <div class="field">
                <label for="taskPrioritySelect">Task priority</label>
                <select
                  id="taskPrioritySelect"
                  [value]="task.priority"
                  [disabled]="savingPriority()"
                  (change)="changePriority(readValue($event))"
                >
                  @for (priority of priorities; track priority) {
                    <option [value]="priority">{{ humanize(priority) }}</option>
                  }
                </select>
              </div>
            } @else {
              <app-status-badge [value]="task.priority"></app-status-badge>
            }
          </section>

          <section class="card detail-card">
            <h3>Assignment</h3>
            @if (canManageTask() && !isArchived()) {
              <div class="field" style="margin-bottom: 10px;">
                <label for="taskAssignee">Assignee</label>
                <select id="taskAssignee" [value]="selectedAssignee()" (change)="selectedAssignee.set(readValue($event))">
                  <option value="">Unassigned</option>
                  @for (member of members(); track member.employeeId) {
                    <option [value]="member.employeeId">
                      {{ member.fullName }} ({{ member.employeeCode }})
                    </option>
                  }
                </select>
                @if (members().length === 0) {
                  <span class="form-note" style="margin: 0;">
                    Only active project members can be assigned. Add members to the project first.
                  </span>
                }
              </div>
              <div class="row" style="gap: 8px;">
                <button
                  type="button"
                  class="btn btn-primary grow"
                  [disabled]="!selectedAssignee() || selectedAssignee() === task.assigneeId || assigning()"
                  (click)="assign()"
                >
                  {{ assigning() ? 'Assigning…' : 'Assign' }}
                </button>
                @if (task.assigneeId) {
                  <button type="button" class="btn" [disabled]="assigning()" (click)="unassign()">Unassign</button>
                }
              </div>
            } @else {
              <p style="margin: 0;">{{ assigneeLabel() }}</p>
            }
          </section>
        </aside>
      </div>
    } @else if (!loading() && !error()) {
      <div class="card card-pad">
        <app-empty-state icon="✓" title="Task not found" message="This task is unavailable or not accessible." />
      </div>
    }

    @if (showForm() && task()) {
      <app-task-form [task]="task()" (saved)="onSaved($event)" (closed)="showForm.set(false)"></app-task-form>
    }
  `,
})
export class TaskDetailPage {
  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly session = inject(SessionService);
  private readonly toasts = inject(ToastService);

  readonly id = input<string>('');
  readonly task = signal<TaskResponse | null>(null);
  readonly project = signal<ProjectResponse | null>(null);
  readonly members = signal<ProjectMemberResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly showForm = signal(false);
  readonly selectedAssignee = signal('');
  readonly assigning = signal(false);
  readonly savingStatus = signal(false);
  readonly savingPriority = signal(false);
  readonly statuses = TASK_STATUSES;
  readonly priorities = TASK_PRIORITIES;

  readonly canManageTask = computed(() => {
    const role = this.session.role();
    if (role === 'ADMIN') {
      return true;
    }
    const project = this.project();
    return role === 'PROJECT_MANAGER' && !!project && project.managerId === this.session.user()?.id;
  });
  readonly isArchived = computed(() => {
    const project = this.project();
    return !!project && project.archivedAt !== null;
  });
  readonly assigneeLabel = computed(() => {
    const task = this.task();
    if (!task?.assigneeId) {
      return 'Unassigned';
    }
    const member = this.members().find((item) => item.employeeId === task.assigneeId);
    return member ? `${member.fullName} (${member.employeeCode})` : shortId(task.assigneeId);
  });

  protected readonly humanize = humanize;
  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly shortId = shortId;

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) {
        this.load();
      }
    });
  }

  load(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.taskService.get(id).subscribe({
      next: (task) => {
        this.task.set(task);
        this.selectedAssignee.set(task.assigneeId ?? '');
        this.loading.set(false);
        this.loadProject(task.projectId);
      },
      error: (error: unknown) => {
        this.task.set(null);
        this.project.set(null);
        this.members.set([]);
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Could not load the task.'));
      },
    });
  }

  loadProject(projectId: string): void {
    this.projectService.get(projectId).subscribe({
      next: (project) => this.project.set(project),
      error: () => this.project.set(null),
    });
    this.projectService.members(projectId).subscribe({
      next: (members) => this.members.set(members),
      error: () => this.members.set([]),
    });
  }

  changeStatus(value: string): void {
    const status = value as TaskStatus;
    const task = this.task();
    if (!task || status === task.status || this.savingStatus()) {
      return;
    }
    this.savingStatus.set(true);
    this.taskService.updateStatus(task.id, status).subscribe({
      next: (updated) => {
        this.savingStatus.set(false);
        this.task.set(updated);
        this.toasts.success('Task status updated.');
      },
      error: (error: unknown) => {
        this.savingStatus.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not update task status.'));
        this.load();
      },
    });
  }

  changePriority(value: string): void {
    const priority = value as TaskPriority;
    const task = this.task();
    if (!task || priority === task.priority || this.savingPriority()) {
      return;
    }
    this.savingPriority.set(true);
    this.taskService.updatePriority(task.id, priority).subscribe({
      next: (updated) => {
        this.savingPriority.set(false);
        this.task.set(updated);
        this.toasts.success('Task priority updated.');
      },
      error: (error: unknown) => {
        this.savingPriority.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not update task priority.'));
        this.load();
      },
    });
  }

  assign(): void {
    const task = this.task();
    const employeeId = this.selectedAssignee();
    if (!task || !employeeId || this.assigning()) {
      return;
    }
    this.assigning.set(true);
    this.taskService.assign(task.id, employeeId).subscribe({
      next: (updated) => {
        this.assigning.set(false);
        this.task.set(updated);
        this.selectedAssignee.set(updated.assigneeId ?? '');
        this.toasts.success('Task assigned.');
      },
      error: (error: unknown) => {
        this.assigning.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not assign the task.'));
      },
    });
  }

  unassign(): void {
    const task = this.task();
    if (!task || this.assigning()) {
      return;
    }
    this.assigning.set(true);
    this.taskService.unassign(task.id).subscribe({
      next: () => {
        this.assigning.set(false);
        this.task.set({ ...task, assigneeId: null });
        this.selectedAssignee.set('');
        this.toasts.success('Task unassigned.');
      },
      error: (error: unknown) => {
        this.assigning.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not unassign the task.'));
      },
    });
  }

  onSaved(task: TaskResponse): void {
    this.showForm.set(false);
    this.task.set(task);
    this.selectedAssignee.set(task.assigneeId ?? '');
    this.loadProject(task.projectId);
  }

  readValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}
