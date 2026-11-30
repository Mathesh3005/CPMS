import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ActivityLogResponse,
  EmployeeResponse,
  PROJECT_STATUSES,
  ProjectMemberResponse,
  ProjectResponse,
  ProjectStatus,
  ProjectTeamResponse,
  TASK_STATUSES,
  TaskResponse,
  TaskStatus,
  TeamResponse,
} from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ConfirmService } from '../../core/services/confirm.service';
import { EmployeeService } from '../../core/services/employee.service';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { TaskService } from '../../core/services/task.service';
import { TeamService } from '../../core/services/team.service';
import { ToastService } from '../../core/services/toast.service';
import { ActivityTimelineComponent } from '../../shared/components/activity-timeline.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, formatDateTime, humanize, percent, shortId } from '../../shared/utils/format.util';
import { ProjectFormComponent } from './project-form.component';

type DetailTab = 'members' | 'teams' | 'tasks' | 'activity';

@Component({
  selector: 'app-project-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    ActivityTimelineComponent,
    ProjectFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Project"
      [title]="project()?.name ?? 'Project'"
      [subtitle]="project() ? project()!.projectCode + ' · ' + (project()!.description || 'No description') : 'Loading project…'"
    >
      <a class="btn btn-ghost" routerLink="/projects">← Back</a>
      @if (project() && canManage() && !isArchived()) {
        <button type="button" class="btn" (click)="showForm.set(true)">Edit</button>
        <button type="button" class="btn btn-danger" (click)="archive()">Archive</button>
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
        <div class="skeleton line" style="width: 30%;"></div>
        <div class="skeleton line" style="width: 60%;"></div>
        <div class="skeleton line" style="width: 45%;"></div>
      </div>
    } @else if (project(); as project) {
      <div class="detail-grid">
        <section class="card detail-card">
          <div class="row-between">
            <div class="row">
              <app-status-badge [value]="project.status"></app-status-badge>
              <app-status-badge [value]="project.priority"></app-status-badge>
              @if (isArchived()) {
                <span class="chip">Archived</span>
              }
            </div>
            <span class="muted small">Created {{ formatDate(project.createdAt) }}</span>
          </div>

          <p style="margin-top: 16px; line-height: 1.65; color: #4d5667;">
            {{ project.description || 'No description provided for this project.' }}
          </p>

          <dl class="kv">
            <div><dt>Project code</dt><dd>{{ project.projectCode }}</dd></div>
            <div><dt>Manager</dt><dd class="mono" [title]="project.managerId">{{ shortId(project.managerId) }}</dd></div>
            <div><dt>Start date</dt><dd>{{ formatDate(project.startDate) }}</dd></div>
            <div><dt>End date</dt><dd>{{ formatDate(project.endDate) }}</dd></div>
            <div>
              <dt>Repository</dt>
              <dd>
                @if (project.repositoryUrl) {
                  <a [href]="project.repositoryUrl" target="_blank" rel="noopener noreferrer">
                    {{ project.repositoryUrl }}
                  </a>
                } @else {
                  —
                }
              </dd>
            </div>
            <div><dt>Last updated</dt><dd>{{ formatDateTime(project.updatedAt) }}</dd></div>
          </dl>
        </section>

        <aside class="stack">
          <section class="card detail-card">
            <h3>Status</h3>
            @if (isArchived()) {
              <div class="alert alert-warn">Archived projects cannot be modified or receive assignments.</div>
            } @else if (canManage()) {
              <div class="field" style="margin-bottom: 10px;">
                <label for="statusSelect">Project status</label>
                <select id="statusSelect" [value]="statusDraft()" (change)="setStatusDraft($event)">
                  @for (status of statuses; track status) {
                    <option [value]="status">{{ humanize(status) }}</option>
                  }
                </select>
              </div>
              <button
                type="button"
                class="btn btn-primary"
                style="width: 100%;"
                [disabled]="savingStatus() || statusDraft() === project.status"
                (click)="applyStatus()"
              >
                {{ savingStatus() ? 'Updating…' : 'Update status' }}
              </button>
            } @else {
              <p class="muted small">
                Only administrators and the owning project manager can change project status.
              </p>
            }
          </section>

          <section class="card detail-card">
            <h3>Summary</h3>
            <div class="distribution">
              <div class="distribution-item">
                <span class="distribution-label">Members</span>
                <span class="distribution-track">
                  <span class="distribution-fill violet" style="width: 100%;"></span>
                </span>
                <span class="distribution-value">{{ members().length }}</span>
              </div>
              <div class="distribution-item">
                <span class="distribution-label">Teams</span>
                <span class="distribution-track">
                  <span class="distribution-fill" style="width: 100%;"></span>
                </span>
                <span class="distribution-value">{{ projectTeams().length }}</span>
              </div>
              <div class="distribution-item">
                <span class="distribution-label">Tasks</span>
                <span class="distribution-track">
                  <span class="distribution-fill green" [style.width.%]="completionRate()"></span>
                </span>
                <span class="distribution-value">{{ tasks().length }}</span>
              </div>
            </div>
            <div class="row" style="gap: 6px; flex-wrap: wrap; margin-top: 14px;">
              <span class="chip">{{ openTasks() }} open</span>
              <span class="chip">{{ completedTasks() }} completed</span>
              <span class="chip">{{ overdueTasks() }} overdue</span>
            </div>
          </section>
        </aside>
      </div>

      <section class="card card-pad" style="margin-top: 16px;">
        <div class="tabs">
          <button type="button" class="tab" [class.active]="activeTab() === 'members'" (click)="activeTab.set('members')">
            Members ({{ members().length }})
          </button>
          <button type="button" class="tab" [class.active]="activeTab() === 'teams'" (click)="activeTab.set('teams')">
            Teams ({{ projectTeams().length }})
          </button>
          <button type="button" class="tab" [class.active]="activeTab() === 'tasks'" (click)="activeTab.set('tasks')">
            Tasks ({{ tasks().length }})
          </button>
          <button type="button" class="tab" [class.active]="activeTab() === 'activity'" (click)="activeTab.set('activity')">
            Activity
          </button>
        </div>

        @switch (activeTab()) {
          @case ('members') {
            @if (canManage() && !isArchived()) {
              <form class="inline-form" (submit)="$event.preventDefault(); addMember()" style="margin-bottom: 14px;">
                <div class="field">
                  <label for="addProjectMember">Add project member</label>
                  <select
                    id="addProjectMember"
                    [value]="selectedMemberId()"
                    (change)="selectedMemberId.set(readValue($event))"
                    [disabled]="employeesLoading() || availableEmployees().length === 0"
                  >
                    <option value="">Select active employee…</option>
                    @for (employee of availableEmployees(); track employee.id) {
                      <option [value]="employee.id">{{ employee.fullName }} ({{ employee.employeeCode }})</option>
                    }
                  </select>
                </div>
                <button type="submit" class="btn btn-primary" [disabled]="!selectedMemberId() || addingMember()">
                  {{ addingMember() ? 'Adding…' : 'Add member' }}
                </button>
              </form>
            }
            @if (membersLoading()) {
              <div class="skeleton line" style="width: 60%;"></div>
              <div class="skeleton line" style="width: 40%;"></div>
            } @else if (membersError()) {
              <div class="alert alert-info">{{ membersError() }}</div>
            } @else if (members().length === 0) {
              <app-empty-state icon="♙" title="No project members" message="Assign employees explicitly to this project." />
            } @else {
              @for (member of members(); track member.employeeId) {
                <div class="list-row">
                  <span class="avatar blue">{{ member.fullName.charAt(0) }}</span>
                  <div class="list-main">
                    <b>{{ member.fullName }}</b>
                    <small>{{ member.employeeCode }} · {{ member.designation || 'No designation' }} · assigned {{ formatDate(member.assignedAt) }}</small>
                  </div>
                  @if (canManage() && !isArchived()) {
                    <button type="button" class="btn btn-sm" (click)="removeMember(member)">Remove</button>
                  }
                </div>
              }
            }
          }

          @case ('teams') {
            @if (canManage() && !isArchived()) {
              <form class="inline-form" (submit)="$event.preventDefault(); addTeam()" style="margin-bottom: 14px;">
                <div class="field">
                  <label for="addProjectTeam">Assign team</label>
                  <select
                    id="addProjectTeam"
                    [value]="selectedTeamId()"
                    (change)="selectedTeamId.set(readValue($event))"
                    [disabled]="teamOptionsLoading() || availableTeams().length === 0"
                  >
                    <option value="">Select active team…</option>
                    @for (team of availableTeams(); track team.id) {
                      <option [value]="team.id">{{ team.name }}</option>
                    }
                  </select>
                </div>
                <button type="submit" class="btn btn-primary" [disabled]="!selectedTeamId() || addingTeam()">
                  {{ addingTeam() ? 'Assigning…' : 'Assign team' }}
                </button>
              </form>
            }
            @if (teamsLoading()) {
              <div class="skeleton line" style="width: 60%;"></div>
            } @else if (teamsError()) {
              <div class="alert alert-info">{{ teamsError() }}</div>
            } @else if (projectTeams().length === 0) {
              <app-empty-state
                icon="◉"
                title="No teams assigned"
                message="Assigned teams help organize the project. Team assignments do not add members implicitly."
              />
            } @else {
              @for (team of projectTeams(); track team.teamId) {
                <div class="list-row">
                  <span class="avatar violet">{{ team.name.charAt(0) }}</span>
                  <div class="list-main">
                    <b>{{ team.name }}</b>
                    <small>Assigned {{ formatDate(team.assignedAt) }}</small>
                  </div>
                  @if (canManage() && !isArchived()) {
                    <button type="button" class="btn btn-sm" (click)="removeTeam(team)">Remove</button>
                  }
                </div>
              }
            }
          }

          @case ('tasks') {
            @if (tasksLoading()) {
              <div class="skeleton line" style="width: 60%;"></div>
            } @else if (tasksError()) {
              <div class="alert alert-info">{{ tasksError() }}</div>
            } @else if (tasks().length === 0) {
              <app-empty-state icon="✓" title="No tasks in this project" message="Tasks created for this project will appear here.">
                <a class="btn btn-primary" routerLink="/tasks" [queryParams]="{ projectId: project.id, create: '1' }">Create task</a>
              </app-empty-state>
            } @else {
              <div class="row" style="gap: 6px; flex-wrap: wrap; margin-bottom: 12px;">
                @for (entry of taskStatusList(); track entry.status) {
                  <span class="chip">{{ humanize(entry.status) }}: {{ entry.count }}</span>
                }
              </div>
              @for (task of tasks().slice(0, 20); track task.id) {
                <div class="list-row">
                  <app-status-badge [value]="task.status"></app-status-badge>
                  <div class="list-main">
                    <b><a [routerLink]="['/tasks', task.id]">{{ task.title }}</a></b>
                    <small>
                      {{ humanize(task.priority) }} priority · due {{ formatDate(task.dueDate) }}
                      @if (task.overdue) {
                        · overdue
                      }
                    </small>
                  </div>
                  <a class="btn btn-sm" [routerLink]="['/tasks', task.id]">Open</a>
                </div>
              }
              <div class="row" style="justify-content: flex-end; margin-top: 12px;">
                <a class="btn-link" routerLink="/tasks" [queryParams]="{ projectId: project.id }">View all tasks →</a>
              </div>
            }
          }

          @case ('activity') {
            @if (activityLoading()) {
              <div class="skeleton line" style="width: 60%;"></div>
            } @else if (activityError()) {
              <div class="alert alert-info">{{ activityError() }}</div>
            } @else {
              <app-activity-timeline [activities]="activities()"></app-activity-timeline>
            }
          }
        }
      </section>
    } @else if (!loading() && !error()) {
      <div class="card card-pad">
        <app-empty-state icon="◈" title="Project not found" message="This project is unavailable or not accessible." />
      </div>
    }

    @if (showForm() && project()) {
      <app-project-form [project]="project()" (saved)="onSaved($event)" (closed)="showForm.set(false)"></app-project-form>
    }
  `,
})
export class ProjectDetailPage {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  private readonly teamService = inject(TeamService);
  private readonly employeeService = inject(EmployeeService);
  private readonly activityService = inject(ActivityService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input<string>('');
  readonly project = signal<ProjectResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly showForm = signal(false);
  readonly activeTab = signal<DetailTab>('members');
  readonly statuses = PROJECT_STATUSES;

  readonly members = signal<ProjectMemberResponse[]>([]);
  readonly membersLoading = signal(false);
  readonly membersError = signal('');
  readonly projectTeams = signal<ProjectTeamResponse[]>([]);
  readonly teamsLoading = signal(false);
  readonly teamsError = signal('');
  readonly tasks = signal<TaskResponse[]>([]);
  readonly tasksLoading = signal(false);
  readonly tasksError = signal('');
  readonly activities = signal<ActivityLogResponse[]>([]);
  readonly activityLoading = signal(false);
  readonly activityError = signal('');
  readonly employees = signal<EmployeeResponse[]>([]);
  readonly employeesLoading = signal(false);
  readonly teamOptions = signal<TeamResponse[]>([]);
  readonly teamOptionsLoading = signal(false);
  readonly selectedMemberId = signal('');
  readonly selectedTeamId = signal('');
  readonly addingMember = signal(false);
  readonly addingTeam = signal(false);
  readonly statusDraft = signal<ProjectStatus>('PLANNING');
  readonly savingStatus = signal(false);

  readonly canManage = computed(() => {
    const role = this.session.role();
    const project = this.project();
    if (!project) {
      return false;
    }
    return role === 'ADMIN' || (role === 'PROJECT_MANAGER' && project.managerId === this.session.user()?.id);
  });
  readonly isArchived = computed(() => this.project()?.archivedAt !== null && this.project()?.archivedAt !== undefined);
  readonly completedTasks = computed(() => this.tasks().filter((task) => task.status === 'COMPLETED').length);
  readonly openTasks = computed(() => this.tasks().length - this.completedTasks());
  readonly overdueTasks = computed(() => this.tasks().filter((task) => task.overdue).length);
  readonly completionRate = computed(() => percent(this.completedTasks(), this.tasks().length));
  readonly taskStatusList = computed(() =>
    TASK_STATUSES.map((status) => ({
      status,
      count: this.tasks().filter((task) => task.status === status).length,
    })),
  );
  readonly availableEmployees = computed(() => {
    const existing = new Set(this.members().map((member) => member.employeeId));
    return this.employees().filter((employee) => !existing.has(employee.id));
  });
  readonly availableTeams = computed(() => {
    const existing = new Set(this.projectTeams().map((team) => team.teamId));
    return this.teamOptions().filter((team) => !existing.has(team.id));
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
    this.projectService.get(id).subscribe({
      next: (project) => {
        this.project.set(project);
        this.statusDraft.set(project.status);
        this.loading.set(false);
        this.loadMembers();
        this.loadProjectTeams();
        this.loadTasks();
        this.loadActivity();
        if (this.canManage()) {
          this.loadEmployees();
          this.loadTeamOptions();
        }
      },
      error: (error: unknown) => {
        this.project.set(null);
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Could not load the project.'));
      },
    });
  }

  loadMembers(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.membersLoading.set(true);
    this.membersError.set('');
    this.projectService.members(id).subscribe({
      next: (members) => {
        this.members.set(members);
        this.membersLoading.set(false);
      },
      error: (error: unknown) => {
        this.members.set([]);
        this.membersLoading.set(false);
        this.membersError.set(apiErrorMessage(error, 'Project members are not accessible.'));
      },
    });
  }

  loadProjectTeams(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.teamsLoading.set(true);
    this.teamsError.set('');
    this.projectService.teams(id).subscribe({
      next: (teams) => {
        this.projectTeams.set(teams);
        this.teamsLoading.set(false);
      },
      error: (error: unknown) => {
        this.projectTeams.set([]);
        this.teamsLoading.set(false);
        this.teamsError.set(apiErrorMessage(error, 'Project teams are not accessible.'));
      },
    });
  }

  async loadTasks(): Promise<void> {
    const id = this.id();
    if (!id) {
      return;
    }
    this.tasksLoading.set(true);
    this.tasksError.set('');
    try {
      const collected = await firstValueFrom(
        collectAllPages((page) => this.taskService.search({ projectId: id, page, size: 100 })),
      );
      this.tasks.set(collected.items);
    } catch (error: unknown) {
      this.tasks.set([]);
      this.tasksError.set(apiErrorMessage(error, 'Could not load project tasks.'));
    } finally {
      this.tasksLoading.set(false);
    }
  }

  loadActivity(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.activityLoading.set(true);
    this.activityError.set('');
    this.activityService.projectActivity(id).subscribe({
      next: (activities) => {
        this.activities.set(activities);
        this.activityLoading.set(false);
      },
      error: (error: unknown) => {
        this.activities.set([]);
        this.activityLoading.set(false);
        this.activityError.set(apiErrorMessage(error, 'Could not load project activity.'));
      },
    });
  }

  async loadEmployees(): Promise<void> {
    if (this.employeesLoading() || this.employees().length > 0) {
      return;
    }
    this.employeesLoading.set(true);
    try {
      const employees = await firstValueFrom(
        collectAllPages((page) => this.employeeService.search({ status: 'ACTIVE', page, size: 100 })),
      );
      this.employees.set(employees.items);
    } catch {
      this.employees.set([]);
    } finally {
      this.employeesLoading.set(false);
    }
  }

  async loadTeamOptions(): Promise<void> {
    if (this.teamOptionsLoading() || this.teamOptions().length > 0) {
      return;
    }
    this.teamOptionsLoading.set(true);
    try {
      const teams = await firstValueFrom(
        collectAllPages((page) => this.teamService.search({ active: true, page, size: 100 })),
      );
      this.teamOptions.set(teams.items);
    } catch {
      this.teamOptions.set([]);
    } finally {
      this.teamOptionsLoading.set(false);
    }
  }

  addMember(): void {
    const projectId = this.id();
    const employeeId = this.selectedMemberId();
    if (!projectId || !employeeId || this.addingMember()) {
      return;
    }
    this.addingMember.set(true);
    this.projectService.addMember(projectId, employeeId).subscribe({
      next: () => {
        this.addingMember.set(false);
        this.selectedMemberId.set('');
        this.toasts.success('Project member added.');
        this.loadMembers();
      },
      error: (error: unknown) => {
        this.addingMember.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not add the project member.'));
      },
    });
  }

  async removeMember(member: ProjectMemberResponse): Promise<void> {
    const projectId = this.id();
    if (!projectId) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Remove project member',
      message: `Remove ${member.fullName} from this project? Tasks must be reassigned or unassigned first.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.projectService.removeMember(projectId, member.employeeId).subscribe({
      next: () => {
        this.toasts.success('Project member removed.');
        this.loadMembers();
        this.loadTasks();
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not remove the project member.')),
    });
  }

  addTeam(): void {
    const projectId = this.id();
    const teamId = this.selectedTeamId();
    if (!projectId || !teamId || this.addingTeam()) {
      return;
    }
    this.addingTeam.set(true);
    this.projectService.addTeam(projectId, teamId).subscribe({
      next: () => {
        this.addingTeam.set(false);
        this.selectedTeamId.set('');
        this.toasts.success('Team assigned to project.');
        this.loadProjectTeams();
      },
      error: (error: unknown) => {
        this.addingTeam.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not assign the team.'));
      },
    });
  }

  async removeTeam(team: ProjectTeamResponse): Promise<void> {
    const projectId = this.id();
    if (!projectId) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Remove project team',
      message: `Remove ${team.name} from this project? Employee project memberships are not affected.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.projectService.removeTeam(projectId, team.teamId).subscribe({
      next: () => {
        this.toasts.success('Team removed from project.');
        this.loadProjectTeams();
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not remove the team.')),
    });
  }

  applyStatus(): void {
    const project = this.project();
    const status = this.statusDraft();
    if (!project || status === project.status || this.savingStatus()) {
      return;
    }
    this.savingStatus.set(true);
    this.projectService.updateStatus(project.id, status).subscribe({
      next: (updated) => {
        this.savingStatus.set(false);
        this.project.set(updated);
        this.statusDraft.set(updated.status);
        this.toasts.success('Project status updated.');
      },
      error: (error: unknown) => {
        this.savingStatus.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not update project status.'));
      },
    });
  }

  async archive(): Promise<void> {
    const project = this.project();
    if (!project) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Archive project',
      message: `Archive ${project.name}? Archived projects are removed from project search and cannot receive assignments.`,
      confirmLabel: 'Archive',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.projectService.archive(project.id).subscribe({
      next: () => {
        this.toasts.success('Project archived.');
        void this.router.navigate(['/projects']);
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not archive the project.')),
    });
  }

  onSaved(saved: ProjectResponse): void {
    this.showForm.set(false);
    this.project.set(saved);
    this.statusDraft.set(saved.status);
    this.load();
  }

  setStatusDraft(event: Event): void {
    this.statusDraft.set(this.readValue(event) as ProjectStatus);
  }

  readValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}
