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
import { TeamRequest, TeamResponse } from '../../core/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/services/api-error.util';
import { TeamService } from '../../core/services/team.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from '../../shared/components/modal.component';

@Component({
  selector: 'app-team-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal
      [title]="isEdit() ? 'Edit team' : 'New team'"
      eyebrow="TEAM"
      [subtitle]="isEdit() ? 'Update the team name and description.' : 'Create a team that can be assigned to projects.'"
      (closed)="closed.emit()"
    >
      @if (formError()) {
        <div class="alert alert-error" style="margin-bottom: 14px;">{{ formError() }}</div>
      }
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="teamName">Team name *</label>
          <input id="teamName" formControlName="name" maxlength="120" placeholder="Platform Engineering" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="field-error">Team name is required (max 120 characters).</span>
          }
          @if (serverErrors()['name']) {
            <span class="field-error">{{ serverErrors()['name'] }}</span>
          }
        </div>
        <div class="field">
          <label for="teamDescription">Description</label>
          <textarea id="teamDescription" formControlName="description" maxlength="10000" placeholder="What does this team own?"></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : isEdit() ? 'Save changes' : 'Create team' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class TeamFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly teamService = inject(TeamService);
  private readonly toasts = inject(ToastService);

  readonly team = input<TeamResponse | null>(null);
  readonly saved = output<TeamResponse>();
  readonly closed = output<void>();

  readonly saving = signal(false);
  readonly formError = signal('');
  readonly serverErrors = signal<Record<string, string>>({});
  readonly isEdit = computed(() => this.team() !== null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', [Validators.maxLength(10000)]],
  });

  ngOnInit(): void {
    const team = this.team();
    if (team) {
      this.form.reset({ name: team.name, description: team.description ?? '' });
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
    const request: TeamRequest = {
      name: value.name.trim(),
      description: value.description.trim() || null,
    };
    const current = this.team();
    this.saving.set(true);
    this.formError.set('');
    this.serverErrors.set({});
    const operation = current ? this.teamService.update(current.id, request) : this.teamService.create(request);
    operation.subscribe({
      next: (team) => {
        this.saving.set(false);
        this.toasts.success(current ? 'Team updated.' : 'Team created.');
        this.saved.emit(team);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error, 'Could not save the team.'));
        this.serverErrors.set(apiFieldErrors(error));
      },
    });
  }
}
