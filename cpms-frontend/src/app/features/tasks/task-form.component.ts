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
import { firstValueFrom } from 'rxjs';
import {
  ProjectResponse,
  TASK_PRIORITIES,
  TaskCreateRequest,
  TaskPriority,
  TaskResponse,
  TaskUpdateRequest,
} from '../../core/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { humanize, shortId } from '../../shared/utils/format.util';

@Component({
  selector: 'app-task-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal
      [title]="isEdit() ? 'Edit task' : 'New task'"
      eyebrow="TASK"
      [subtitle]="
        isEdit()
          ? 'Update task details. Status, priority and assignment are managed from the task view.'
          : 'Create a task inside an accessible, active project.'
      "
      [wide]="true"
      (closed)="closed.emit()"
    >
      @if (formError()) {
        <div class="alert alert-error" style="margin-bottom: 14px;">{{ formError() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          @if (isEdit()) {
            <div class="field field-full">
              <label>Project</label>
              <input class="mono" [value]="shortId(task()!.projectId)" readonly />
            </div>
          } @else {
            <div class="field field-full">
              <label for="taskProject">Project *</label>
              <select id="taskProject" formControlName="projectId" [disabled]="projectsLoading()">
                <option value="">{{ projectsLoading() ? 'Loading projects…' : 'Select project…' }}</option>
                @for (project of projects(); track project.id) {
                  <option [value]="project.id">{{ project.name }} ({{ project.projectCode }})</option>
                }
              </select>
              @if (form.controls.projectId.touched && form.controls.projectId.invalid) {
                <span class="field-error">Select a project.</span>
              }
              @if (!projectsLoading() && projects().length === 0) {
                <span class="form-note" style="margin: 0;">
                  No active projects are available to you. Ask an administrator to assign you to a project.
                </span>
              }
            </div>
          }

          <div class="field field-full">
            <label for="taskTitle">Title *</label>
            <input id="taskTitle" formControlName="title" maxlength="200" placeholder="Implement dashboard filters" />
            @if (form.controls.title.touched && form.controls.title.invalid) {
              <span class="field-error">Title is required (max 200 characters).</span>
            }
            @if (serverErrors()['title']) {
              <span class="field-error">{{ serverErrors()['title'] }}</span>
            }
          </div>

          <div class="field">
            <label for="taskPriority">Priority</label>
            @if (isEdit()) {
              <input [value]="humanize(task()!.priority)" readonly />
            } @else {
              <select id="taskPriority" formControlName="priority">
                @for (priority of priorities; track priority) {
                  <option [value]="priority">{{ humanize(priority) }}</option>
                }
              </select>
            }
          </div>

          <div class="field">
            <label for="taskStartDate">Start date</label>
            <input id="taskStartDate" type="date" formControlName="startDate" />
          </div>

          <div class="field">
            <label for="taskDueDate">Due date</label>
            <input id="taskDueDate" type="date" formControlName="dueDate" />
            @if (form.controls.dueDate.touched && form.controls.dueDate.invalid) {
              <span class="field-error">Due date cannot be before the start date.</span>
            }
          </div>

          <div class="field field-full">
            <label for="taskDescription">Description</label>
            <textarea
              id="taskDescription"
              formControlName="description"
              maxlength="10000"
              placeholder="Acceptance criteria and context"
            ></textarea>
            @if (form.controls.description.touched && form.controls.description.invalid) {
              <span class="field-error">Description cannot exceed 10000 characters.</span>
            }
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : isEdit() ? 'Save changes' : 'Create task' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class TaskFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly toasts = inject(ToastService);

  readonly task = input<TaskResponse | null>(null);
  readonly initialProjectId = input<string>('');
  readonly saved = output<TaskResponse>();
  readonly closed = output<void>();

  readonly saving = signal(false);
  readonly formError = signal('');
  readonly serverErrors = signal<Record<string, string>>({});
  readonly projects = signal<ProjectResponse[]>([]);
  readonly projectsLoading = signal(false);
  readonly isEdit = computed(() => this.task() !== null);
  readonly priorities = TASK_PRIORITIES;

  protected readonly humanize = humanize;
  protected readonly shortId = shortId;

  readonly form = this.fb.nonNullable.group({
    projectId: ['', [Validators.required]],
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(10000)]],
    priority: ['MEDIUM' as TaskPriority],
    startDate: [''],
    dueDate: [''],
  });

  ngOnInit(): void {
    const task = this.task();
    if (task) {
      this.form.reset({
        projectId: task.projectId,
        title: task.title,
        description: task.description ?? '',
        priority: task.priority,
        startDate: task.startDate ?? '',
        dueDate: task.dueDate ?? '',
      });
      this.form.controls.projectId.disable({ emitEvent: false });
      return;
    }
    this.validateDateRange();
    void this.loadProjects();
  }

  async loadProjects(): Promise<void> {
    this.projectsLoading.set(true);
    try {
      const projects = await firstValueFrom(
        collectAllPages((page) => this.projectService.search({ page, size: 100 })),
      );
      this.projects.set(projects.items);
      const initial = this.initialProjectId();
      if (initial && projects.items.some((project) => project.id === initial)) {
        this.form.controls.projectId.setValue(initial);
      }
    } catch {
      this.projects.set([]);
    } finally {
      this.projectsLoading.set(false);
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
    if (value.startDate && value.dueDate && value.dueDate < value.startDate) {
      this.formError.set('Task due date cannot be before its start date.');
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    this.serverErrors.set({});
    const current = this.task();
    if (current) {
      const request: TaskUpdateRequest = {
        title: value.title.trim(),
        description: value.description.trim() || null,
        startDate: value.startDate || null,
        dueDate: value.dueDate || null,
      };
      this.taskService.update(current.id, request).subscribe({
        next: (task) => {
          this.saving.set(false);
          this.toasts.success('Task updated.');
          this.saved.emit(task);
        },
        error: (error: unknown) => this.handleError(error),
      });
      return;
    }
    const request: TaskCreateRequest = {
      projectId: value.projectId,
      title: value.title.trim(),
      description: value.description.trim() || null,
      priority: value.priority,
      startDate: value.startDate || null,
      dueDate: value.dueDate || null,
    };
    this.taskService.create(request).subscribe({
      next: (task) => {
        this.saving.set(false);
        this.toasts.success('Task created.');
        this.saved.emit(task);
      },
      error: (error: unknown) => this.handleError(error),
    });
  }

  private handleError(error: unknown): void {
    this.saving.set(false);
    this.formError.set(apiErrorMessage(error, 'Could not save the task.'));
    this.serverErrors.set(apiFieldErrors(error));
  }

  private validateDateRange(): void {
    this.form.controls.dueDate.addValidators((control) => {
      const start = this.form.controls.startDate.value;
      const due = control.value;
      return start && due && due < start ? { beforeStart: true } : null;
    });
  }
}
