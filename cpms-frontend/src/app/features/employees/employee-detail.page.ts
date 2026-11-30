import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeResponse } from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { ConfirmService } from '../../core/services/confirm.service';
import { EmployeeService } from '../../core/services/employee.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate, formatDateTime, humanize } from '../../shared/utils/format.util';
import { EmployeeFormComponent } from './employee-form.component';

@Component({
  selector: 'app-employee-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    EmployeeFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Employee profile"
      [title]="employee()?.fullName ?? 'Employee'"
      [subtitle]="employee() ? employee()!.employeeCode : 'Loading employee profile…'"
    >
      <a class="btn btn-ghost" [routerLink]="backLink()">← Back</a>
      @if (employee() && canManage()) {
        <button type="button" class="btn" (click)="showForm.set(true)">Edit</button>
        @if (employee()!.employmentStatus === 'ACTIVE') {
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
        <div class="skeleton line" style="width: 30%;"></div>
        <div class="skeleton line" style="width: 60%;"></div>
        <div class="skeleton line" style="width: 45%;"></div>
      </div>
    } @else if (employee(); as employee) {
      <div class="detail-grid">
        <section class="card detail-card">
          <div class="row-between" style="margin-bottom: 6px;">
            <div class="row">
              <span class="avatar lg blue">{{ employee.fullName.charAt(0) }}</span>
              <div>
                <h2>{{ employee.fullName }}</h2>
                <p class="muted small">{{ employee.designation || 'No designation' }}</p>
              </div>
            </div>
            <app-status-badge [value]="employee.employmentStatus"></app-status-badge>
          </div>
          <dl class="kv">
            <div><dt>Employee code</dt><dd>{{ employee.employeeCode }}</dd></div>
            <div><dt>Department</dt><dd>{{ employee.department || '—' }}</dd></div>
            <div><dt>Designation</dt><dd>{{ employee.designation || '—' }}</dd></div>
            <div><dt>Phone</dt><dd>{{ employee.phone || '—' }}</dd></div>
            <div><dt>Joining date</dt><dd>{{ formatDate(employee.joiningDate) }}</dd></div>
            <div><dt>Employment status</dt><dd>{{ humanize(employee.employmentStatus) }}</dd></div>
          </dl>
        </section>

        <aside class="card detail-card">
          <h3>Record information</h3>
          <dl class="kv" style="grid-template-columns: 1fr;">
            <div><dt>Employee ID</dt><dd class="mono">{{ employee.id }}</dd></div>
            <div><dt>Created</dt><dd>{{ formatDateTime(employee.createdAt) }}</dd></div>
            <div><dt>Last updated</dt><dd>{{ formatDateTime(employee.updatedAt) }}</dd></div>
          </dl>
          @if (!canManage()) {
            <div class="alert alert-info" style="margin-top: 16px;">
              Employee profile modifications are limited to administrators.
            </div>
          }
        </aside>
      </div>
    } @else if (!loading() && !error()) {
      <div class="card card-pad">
        <app-empty-state
          icon="♙"
          title="Employee not found"
          message="This profile is unavailable or not accessible to your account."
        />
      </div>
    }

    @if (showForm() && employee()) {
      <app-employee-form
        [employee]="employee()"
        (saved)="onSaved()"
        (closed)="showForm.set(false)"
      ></app-employee-form>
    }
  `,
})
export class EmployeeDetailPage {
  private readonly employeeService = inject(EmployeeService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  readonly id = input<string>('');
  readonly employee = signal<EmployeeResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly showForm = signal(false);
  readonly canManage = computed(() => this.session.role() === 'ADMIN');
  readonly backLink = computed(() =>
    this.session.role() === 'EMPLOYEE' ? '/dashboard' : '/employees',
  );

  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly humanize = humanize;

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
    this.employeeService.get(id).subscribe({
      next: (employee) => {
        this.employee.set(employee);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.employee.set(null);
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Could not load the employee.'));
      },
    });
  }

  onSaved(): void {
    this.showForm.set(false);
    this.load();
  }

  async deactivate(): Promise<void> {
    const employee = this.employee();
    if (!employee) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Deactivate employee',
      message: `Deactivate ${employee.fullName}? Their profile will be marked inactive.`,
      confirmLabel: 'Deactivate',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.employeeService.deactivate(employee.id).subscribe({
      next: () => {
        this.toasts.success('Employee deactivated.');
        this.load();
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not deactivate employee.')),
    });
  }
}
