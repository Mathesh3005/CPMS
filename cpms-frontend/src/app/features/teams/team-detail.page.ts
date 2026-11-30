import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { EmployeeResponse, TeamMemberResponse, TeamResponse } from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ConfirmService } from '../../core/services/confirm.service';
import { EmployeeService } from '../../core/services/employee.service';
import { SessionService } from '../../core/services/session.service';
import { TeamService } from '../../core/services/team.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, formatDateTime } from '../../shared/utils/format.util';
import { TeamFormComponent } from './team-form.component';

@Component({
  selector: 'app-team-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    TeamFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Team"
      [title]="team()?.name ?? 'Team'"
      [subtitle]="team()?.description || 'Team details and current membership.'"
    >
      <a class="btn btn-ghost" routerLink="/teams">← Back</a>
      @if (team() && canManage()) {
        <button type="button" class="btn" (click)="showForm.set(true)">Edit</button>
        @if (team()!.active) {
          <button type="button" class="btn btn-danger" (click)="deactivate()">Deactivate</button>
        }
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
      </div>
    } @else if (team(); as team) {
      <div class="detail-grid">
        <section class="card detail-card">
          <div class="row-between" style="margin-bottom: 4px;">
            <h2>{{ team.name }}</h2>
            <app-status-badge [value]="team.active ? 'ACTIVE' : 'INACTIVE'"></app-status-badge>
          </div>
          <p class="muted" style="margin-top: 8px; line-height: 1.6;">
            {{ team.description || 'No description provided.' }}
          </p>
          <dl class="kv">
            <div><dt>Team ID</dt><dd class="mono">{{ team.id }}</dd></div>
            <div><dt>Status</dt><dd>{{ team.active ? 'Active' : 'Inactive' }}</dd></div>
            <div><dt>Created</dt><dd>{{ formatDateTime(team.createdAt) }}</dd></div>
            <div><dt>Last updated</dt><dd>{{ formatDateTime(team.updatedAt) }}</dd></div>
          </dl>

          <div class="section-title" style="margin-top: 24px;">
            <h2>Members</h2>
            <span class="chip">{{ members().length }} current</span>
          </div>

          @if (membersLoading()) {
            <div class="skeleton line" style="width: 70%;"></div>
            <div class="skeleton line" style="width: 55%;"></div>
          } @else if (membersError()) {
            <div class="alert alert-info">
              {{ membersError() }}
            </div>
          } @else if (members().length === 0) {
            <app-empty-state
              icon="♙"
              title="No current members"
              message="Add employees to this team to build its roster."
            />
          } @else {
            <div>
              @for (member of members(); track member.employeeId) {
                <div class="list-row">
                  <span class="avatar blue">{{ member.fullName.charAt(0) }}</span>
                  <div class="list-main">
                    <b>{{ member.fullName }}</b>
                    <small>
                      {{ member.employeeCode }}
                      · {{ member.designation || 'No designation' }}
                      · joined {{ formatDate(member.joinedAt) }}
                    </small>
                  </div>
                  @if (canManage()) {
                    <button type="button" class="btn btn-sm" (click)="removeMember(member)">Remove</button>
                  }
                </div>
              }
            </div>
          }
        </section>

        <aside class="card detail-card">
          <h3>Membership</h3>
          @if (canManage()) {
            @if (team.active) {
              <div class="field">
                <label for="memberSelect">Add an active employee</label>
                <select
                  id="memberSelect"
                  [value]="selectedEmployeeId()"
                  (change)="selectedEmployeeId.set(readValue($event))"
                  [disabled]="employeesLoading() || employees().length === 0"
                >
                  <option value="">Select employee…</option>
                  @for (employee of employees(); track employee.id) {
                    <option [value]="employee.id">
                      {{ employee.fullName }} ({{ employee.employeeCode }})
                    </option>
                  }
                </select>
              </div>
              <button
                type="button"
                class="btn btn-primary"
                style="width: 100%;"
                [disabled]="!selectedEmployeeId() || adding()"
                (click)="addMember()"
              >
                {{ adding() ? 'Adding…' : 'Add member' }}
              </button>
              @if (!employeesLoading() && employees().length === 0) {
                <p class="muted small" style="margin-top: 8px;">No active employees are available to add.</p>
              }
            } @else {
              <div class="alert alert-warn">Inactive teams cannot receive new members.</div>
            }
          } @else {
            <div class="alert alert-info">
              Team membership changes are restricted to administrators. You can view team details,
              and members can see the roster when allowed by the API.
            </div>
          }
        </aside>
      </div>
    } @else if (!loading() && !error()) {
      <div class="card card-pad">
        <app-empty-state icon="◉" title="Team not found" message="This team is unavailable or not accessible." />
      </div>
    }

    @if (showForm() && team()) {
      <app-team-form [team]="team()" (saved)="onSaved()" (closed)="showForm.set(false)"></app-team-form>
    }
  `,
})
export class TeamDetailPage {
  private readonly teamService = inject(TeamService);
  private readonly employeeService = inject(EmployeeService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  readonly id = input<string>('');
  readonly team = signal<TeamResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly showForm = signal(false);
  readonly members = signal<TeamMemberResponse[]>([]);
  readonly membersLoading = signal(false);
  readonly membersError = signal('');
  readonly employees = signal<EmployeeResponse[]>([]);
  readonly employeesLoading = signal(false);
  readonly selectedEmployeeId = signal('');
  readonly adding = signal(false);
  readonly canManage = computed(() => this.session.role() === 'ADMIN');

  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;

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
    this.teamService.get(id).subscribe({
      next: (team) => {
        this.team.set(team);
        this.loading.set(false);
        this.loadMembers();
        if (this.canManage()) {
          this.loadEmployees();
        }
      },
      error: (error: unknown) => {
        this.team.set(null);
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Could not load the team.'));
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
    this.teamService.members(id).subscribe({
      next: (members) => {
        this.members.set(members);
        this.membersLoading.set(false);
      },
      error: (error: unknown) => {
        this.members.set([]);
        this.membersLoading.set(false);
        this.membersError.set(
          apiErrorMessage(error, 'The member roster is restricted for your account.'),
        );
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
        collectAllPages((page) =>
          this.employeeService.search({ status: 'ACTIVE', page, size: 100 }),
        ),
      );
      this.employees.set(employees.items);
    } catch {
      this.employees.set([]);
    } finally {
      this.employeesLoading.set(false);
    }
  }

  addMember(): void {
    const teamId = this.id();
    const employeeId = this.selectedEmployeeId();
    if (!teamId || !employeeId || this.adding()) {
      return;
    }
    this.adding.set(true);
    this.teamService.addMember(teamId, employeeId).subscribe({
      next: () => {
        this.adding.set(false);
        this.selectedEmployeeId.set('');
        this.toasts.success('Employee added to the team.');
        this.loadMembers();
      },
      error: (error: unknown) => {
        this.adding.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not add the team member.'));
      },
    });
  }

  async removeMember(member: TeamMemberResponse): Promise<void> {
    const teamId = this.id();
    if (!teamId) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Remove team member',
      message: `Remove ${member.fullName} from this team? Project memberships are not affected.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.teamService.removeMember(teamId, member.employeeId).subscribe({
      next: () => {
        this.toasts.success('Team member removed.');
        this.loadMembers();
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not remove the team member.')),
    });
  }

  onSaved(): void {
    this.showForm.set(false);
    this.load();
  }

  async deactivate(): Promise<void> {
    const team = this.team();
    if (!team) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Deactivate team',
      message: `Deactivate ${team.name}? Inactive teams cannot be assigned to projects.`,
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
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not deactivate the team.')),
    });
  }

  readValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}
