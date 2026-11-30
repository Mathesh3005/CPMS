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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  ProjectPriority,
  ProjectRequest,
  ProjectResponse,
  ProjectStatus,
} from '../../core/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/services/api-error.util';
import { ProjectService } from '../../core/services/project.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { humanize } from '../../shared/utils/format.util';

const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

@Component({
  selector: 'app-project-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal
      [title]="isEdit() ? 'Edit project' : 'New project'"
      eyebrow="PROJECT"
      [subtitle]="
        isEdit()
          ? 'Update the project details. Only administrators and the owning project manager can edit.'
          : 'Create a project and assign its manager.'
      "
      [wide]="true"
      (closed)="closed.emit()"
    >
      @if (formError()) {
        <div class="alert alert-error" style="margin-bottom: 14px;">{{ formError() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="projectCode">Project code *</label>
            <input id="projectCode" formControlName="projectCode" maxlength="40" placeholder="CPMS-046" />
            @if (form.controls.projectCode.touched && form.controls.projectCode.invalid) {
              <span class="field-error">Project code is required (max 40 characters).</span>
            }
            @if (serverErrors()['projectCode']) {
              <span class="field-error">{{ serverErrors()['projectCode'] }}</span>
            }
          </div>

          <div class="field">
            <label for="projectName">Project name *</label>
            <input id="projectName" formControlName="name" maxlength="180" placeholder="Aurora Analytics" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <span class="field-error">Project name is required (max 180 characters).</span>
            }
          </div>

          <div class="field field-full">
            <label for="projectManager">Manager ID (UUID) *</label>
            <input
              id="projectManager"
              formControlName="managerId"
              [readonly]="isManager()"
              placeholder="Active PROJECT_MANAGER account UUID"
            />
            @if (isManager()) {
              <span class="form-note" style="margin: 0;">
                A project manager can only create projects assigned to their own account.
              </span>
            } @else {
              <span class="form-note" style="margin: 0;">
                The API requires an active PROJECT_MANAGER account UUID. There is no user directory
                endpoint, so enter the manager's user ID explicitly.
              </span>
            }
            @if (form.controls.managerId.touched && form.controls.managerId.invalid) {
              <span class="field-error">A valid manager UUID is required.</span>
            }
          </div>

          <div class="field">
            <label for="projectStatus">Status</label>
            <select id="projectStatus" formControlName="status">
              @for (status of statuses; track status) {
                <option [value]="status">{{ humanize(status) }}</option>
              }
            </select>
          </div>

          <div class="field">
            <label for="projectPriority">Priority</label>
            <select id="projectPriority" formControlName="priority">
              @for (priority of priorities; track priority) {
                <option [value]="priority">{{ humanize(priority) }}</option>
              }
            </select>
          </div>

          <div class="field">
            <label for="startDate">Start date</label>
            <input id="startDate" type="date" formControlName="startDate" />
          </div>

          <div class="field">
            <label for="endDate">End date</label>
            <input id="endDate" type="date" formControlName="endDate" />
          </div>

          <div class="field field-full">
            <label for="repositoryUrl">Repository URL</label>
            <input id="repositoryUrl" formControlName="repositoryUrl" maxlength="2048" placeholder="https://github.com/org/repo" />
            @if (form.controls.repositoryUrl.touched && form.controls.repositoryUrl.invalid) {
              <span class="field-error">Repository URL must be a valid HTTP or HTTPS URL.</span>
            }
          </div>

          <div class="field field-full">
            <label for="projectDescription">Description</label>
            <textarea id="projectDescription" formControlName="description" maxlength="10000" placeholder="Project scope and goals"></textarea>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : isEdit() ? 'Save changes' : 'Create project' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class ProjectFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly projectService = inject(ProjectService);
  private readonly session = inject(SessionService);
  private readonly toasts = inject(ToastService);

  readonly project = input<ProjectResponse | null>(null);
  readonly saved = output<ProjectResponse>();
  readonly closed = output<void>();

  readonly saving = signal(false);
  readonly formError = signal('');
  readonly serverErrors = signal<Record<string, string>>({});
  readonly isEdit = computed(() => this.project() !== null);
  readonly isManager = computed(() => this.session.role() === 'PROJECT_MANAGER');
  readonly statuses = PROJECT_STATUSES;
  readonly priorities = PROJECT_PRIORITIES;

  protected readonly humanize = humanize;

  readonly form = this.fb.nonNullable.group({
    projectCode: ['', [Validators.required, Validators.maxLength(40)]],
    name: ['', [Validators.required, Validators.maxLength(180)]],
    description: ['', [Validators.maxLength(10000)]],
    managerId: ['', [Validators.required, Validators.pattern(UUID_PATTERN)]],
    status: ['PLANNING' as ProjectStatus],
    priority: ['MEDIUM' as ProjectPriority],
    startDate: [''],
    endDate: [''],
    repositoryUrl: ['', [Validators.maxLength(2048), Validators.pattern(/^https?:\/\/\S+$/i)]],
  });

  ngOnInit(): void {
    const project = this.project();
    if (project) {
      this.form.reset({
        projectCode: project.projectCode,
        name: project.name,
        description: project.description ?? '',
        managerId: project.managerId,
        status: project.status,
        priority: project.priority,
        startDate: project.startDate ?? '',
        endDate: project.endDate ?? '',
        repositoryUrl: project.repositoryUrl ?? '',
      });
      if (this.isManager()) {
        this.form.controls.managerId.setValue(this.session.user()?.id ?? project.managerId);
      }
    } else {
      this.form.reset({
        projectCode: '',
        name: '',
        description: '',
        managerId: this.isManager() ? (this.session.user()?.id ?? '') : '',
        status: 'PLANNING',
        priority: 'MEDIUM',
        startDate: '',
        endDate: '',
        repositoryUrl: '',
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
    if (value.startDate && value.endDate && value.endDate < value.startDate) {
      this.formError.set('Project end date cannot be before its start date.');
      return;
    }
    const request: ProjectRequest = {
      projectCode: value.projectCode.trim(),
      name: value.name.trim(),
      description: value.description.trim() || null,
      managerId: value.managerId.trim(),
      status: value.status,
      priority: value.priority,
      startDate: value.startDate || null,
      endDate: value.endDate || null,
      repositoryUrl: value.repositoryUrl.trim() || null,
    };
    const current = this.project();
    this.saving.set(true);
    this.formError.set('');
    this.serverErrors.set({});
    const operation = current
      ? this.projectService.update(current.id, request)
      : this.projectService.create(request);
    operation.subscribe({
      next: (project) => {
        this.saving.set(false);
        this.toasts.success(current ? 'Project updated.' : 'Project created.');
        this.saved.emit(project);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error, 'Could not save the project.'));
        this.serverErrors.set(apiFieldErrors(error));
      },
    });
  }
}
