import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { EmployeeRequest, EmployeeResponse } from '../../core/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/services/api-error.util';
import { EmployeeService } from '../../core/services/employee.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from '../../shared/components/modal.component';

function notFutureDate(control: AbstractControl): ValidationErrors | null {
  if (!control.value) {
    return null;
  }
  const selected = new Date(String(control.value));
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return selected.getTime() > today.getTime() ? { future: true } : null;
}

@Component({
  selector: 'app-employee-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal
      [title]="isEdit() ? 'Edit employee' : 'New employee'"
      [eyebrow]="isEdit() ? 'EMPLOYEE PROFILE' : 'EMPLOYEE PROFILE'"
      [subtitle]="
        isEdit()
          ? 'Update the employee profile. The employee code must remain unique.'
          : 'Create an employee profile. This does not create a login account.'
      "
      (closed)="closed.emit()"
    >
      @if (formError()) {
        <div class="alert alert-error" style="margin-bottom: 14px;">{{ formError() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="employeeCode">Employee code *</label>
            <input id="employeeCode" formControlName="employeeCode" maxlength="40" placeholder="EMP-001" />
            @if (form.controls.employeeCode.touched && form.controls.employeeCode.invalid) {
              <span class="field-error">Employee code is required (max 40 characters).</span>
            }
            @if (serverErrors()['employeeCode']) {
              <span class="field-error">{{ serverErrors()['employeeCode'] }}</span>
            }
          </div>

          <div class="field">
            <label for="fullName">Full name *</label>
            <input id="fullName" formControlName="fullName" maxlength="160" placeholder="Jordan Lee" />
            @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
              <span class="field-error">Full name is required (max 160 characters).</span>
            }
            @if (serverErrors()['fullName']) {
              <span class="field-error">{{ serverErrors()['fullName'] }}</span>
            }
          </div>

          <div class="field">
            <label for="department">Department</label>
            <input id="department" formControlName="department" maxlength="120" placeholder="Engineering" />
          </div>

          <div class="field">
            <label for="designation">Designation</label>
            <input id="designation" formControlName="designation" maxlength="120" placeholder="Senior Engineer" />
          </div>

          <div class="field">
            <label for="phone">Phone</label>
            <input id="phone" formControlName="phone" maxlength="30" placeholder="+1 555 0100" />
          </div>

          <div class="field">
            <label for="joiningDate">Joining date</label>
            <input id="joiningDate" type="date" formControlName="joiningDate" />
            @if (form.controls.joiningDate.errors?.['future']) {
              <span class="field-error">Joining date cannot be in the future.</span>
            }
          </div>

          <div class="field field-full">
            <label for="userId">Linked employee account (optional)</label>
            <input id="userId" formControlName="userId" maxlength="36" placeholder="Existing EMPLOYEE account UUID" />
            <span class="form-note" style="margin: 0;">
              Only an existing user account with the EMPLOYEE role can be linked. Leave blank to
              keep the profile unlinked.
            </span>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : isEdit() ? 'Save changes' : 'Create employee' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class EmployeeFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly toasts = inject(ToastService);

  readonly employee = input<EmployeeResponse | null>(null);
  readonly saved = output<EmployeeResponse>();
  readonly closed = output<void>();

  readonly saving = signal(false);
  readonly formError = signal('');
  readonly serverErrors = signal<Record<string, string>>({});
  readonly isEdit = computed(() => this.employee() !== null);

  readonly form = this.fb.nonNullable.group({
    employeeCode: ['', [Validators.required, Validators.maxLength(40)]],
    fullName: ['', [Validators.required, Validators.maxLength(160)]],
    department: ['', [Validators.maxLength(120)]],
    designation: ['', [Validators.maxLength(120)]],
    phone: ['', [Validators.maxLength(30)]],
    joiningDate: ['', [notFutureDate]],
    userId: ['', [Validators.maxLength(36)]],
  });

  ngOnInit(): void {
    const employee = this.employee();
    if (employee) {
      this.form.reset({
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        department: employee.department ?? '',
        designation: employee.designation ?? '',
        phone: employee.phone ?? '',
        joiningDate: employee.joiningDate ?? '',
        userId: '',
      });
    }
  }

  submit(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: EmployeeRequest = {
      employeeCode: value.employeeCode.trim(),
      fullName: value.fullName.trim(),
      department: value.department.trim() || null,
      designation: value.designation.trim() || null,
      phone: value.phone.trim() || null,
      joiningDate: value.joiningDate || null,
      userId: value.userId.trim() || null,
    };
    const current = this.employee();
    this.saving.set(true);
    this.formError.set('');
    this.serverErrors.set({});
    const operation = current
      ? this.employeeService.update(current.id, request)
      : this.employeeService.create(request);
    operation.subscribe({
      next: (employee) => {
        this.saving.set(false);
        this.toasts.success(current ? 'Employee updated.' : 'Employee created.');
        this.saved.emit(employee);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error, 'Could not save the employee.'));
        this.serverErrors.set(apiFieldErrors(error));
      },
    });
  }
}
