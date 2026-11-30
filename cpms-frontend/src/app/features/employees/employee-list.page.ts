import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { EmployeeResponse, EmploymentStatus, PageResponse } from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { ConfirmService } from '../../core/services/confirm.service';
import { EmployeeService } from '../../core/services/employee.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { formatDate } from '../../shared/utils/format.util';
import { EmployeeFormComponent } from './employee-form.component';

@Component({
  selector: 'app-employee-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    EmployeeFormComponent,
  ],
  template: `
    <app-page-header
      eyebrow="People"
      title="Employees"
      subtitle="Employee profiles visible to your role. Creation and deactivation are restricted to administrators."
    >
      @if (canManage()) {
        <button type="button" class="btn btn-primary" (click)="openCreate()">＋ New employee</button>
      }
    </app-page-header>

    <form class="filter-bar" [formGroup]="filter">
      <div class="field search-field">
        <label for="employeeSearch">Search</label>
        <input id="employeeSearch" formControlName="q" placeholder="Name, code, department or designation" />
      </div>
      <div class="field">
        <label for="employeeStatus">Status</label>
        <select id="employeeStatus" formControlName="status">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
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
          icon="♙"
          title="No employees found"
          message="Try adjusting the search or status filter."
        />
      } @else if (data(); as page) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (employee of page.content; track employee.id) {
                <tr class="clickable" (click)="open(employee)">
                  <td>
                    <div class="cell-title">{{ employee.fullName }}</div>
                    <div class="cell-sub">{{ employee.employeeCode }}</div>
                  </td>
                  <td>{{ employee.department || '—' }}</td>
                  <td>{{ employee.designation || '—' }}</td>
                  <td><app-status-badge [value]="employee.employmentStatus"></app-status-badge></td>
                  <td class="muted">{{ formatDate(employee.joiningDate) }}</td>
                  <td>
                    @if (canManage()) {
                      <div class="row-actions">
                        <button
                          type="button"
                          class="btn btn-sm"
                          (click)="$event.stopPropagation(); openEdit(employee)"
                        >
                          Edit
                        </button>
                        @if (employee.employmentStatus === 'ACTIVE') {
                          <button
                            type="button"
                            class="btn btn-sm"
                            (click)="$event.stopPropagation(); deactivate(employee)"
                          >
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
      <app-employee-form
        [employee]="editing()"
        (saved)="onSaved()"
        (closed)="showForm.set(false)"
      ></app-employee-form>
    }
  `,
})
export class EmployeeListPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly data = signal<PageResponse<EmployeeResponse> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly page = signal(0);
  readonly size = 20;
  readonly showForm = signal(false);
  readonly editing = signal<EmployeeResponse | null>(null);
  readonly canManage = computed(() => this.session.role() === 'ADMIN');

  protected readonly formatDate = formatDate;

  readonly filter = this.fb.nonNullable.group({
    q: [''],
    status: [''],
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
    this.employeeService
      .search({
        q: value.q.trim() || undefined,
        status: value.status ? (value.status as EmploymentStatus) : undefined,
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
          this.error.set(apiErrorMessage(error, 'Could not load employees.'));
        },
      });
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  open(employee: EmployeeResponse): void {
    void this.router.navigate(['/employees', employee.id]);
  }

  openCreate(): void {
    this.editing.set(null);
    this.showForm.set(true);
  }

  openEdit(employee: EmployeeResponse): void {
    this.editing.set(employee);
    this.showForm.set(true);
  }

  onSaved(): void {
    this.showForm.set(false);
    this.editing.set(null);
    this.load();
  }

  async deactivate(employee: EmployeeResponse): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Deactivate employee',
      message: `Deactivate ${employee.fullName}? Their profile will be marked inactive, which also prevents new assignments.`,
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
