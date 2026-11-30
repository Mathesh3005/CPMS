import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ActivityLogResponse, ProjectResponse } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { collectAllPages } from '../../core/services/collections.util';
import { ProjectService } from '../../core/services/project.service';
import { ActivityTimelineComponent } from '../../shared/components/activity-timeline.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';

@Component({
  selector: 'app-activity-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, EmptyStateComponent, ActivityTimelineComponent],
  template: `
    <app-page-header
      eyebrow="Audit"
      title="Activity"
      subtitle="The API exposes activity logs per project. Select an accessible project to review its recorded events."
    >
      <button type="button" class="btn" [disabled]="!selectedProjectId() || loading()" (click)="loadActivity()">
        Refresh
      </button>
    </app-page-header>

    @if (projectsError()) {
      <div class="alert alert-error" style="margin-bottom: 14px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ projectsError() }}</span>
        <button type="button" class="btn btn-sm" (click)="loadProjects()">Retry</button>
      </div>
    }

    <div class="filter-bar">
      <div class="field" style="min-width: 280px;">
        <label for="activityProject">Project</label>
        <select
          id="activityProject"
          [value]="selectedProjectId()"
          [disabled]="projectsLoading() || projects().length === 0"
          (change)="onProjectChange($event)"
        >
          @if (projectsLoading()) {
            <option value="">Loading projects…</option>
          } @else if (projects().length === 0) {
            <option value="">No accessible projects</option>
          }
          @for (project of projects(); track project.id) {
            <option [value]="project.id">{{ project.name }} ({{ project.projectCode }})</option>
          }
        </select>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error" style="margin-bottom: 14px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ error() }}</span>
        <button type="button" class="btn btn-sm" (click)="loadActivity()">Retry</button>
      </div>
    }

    <section class="card card-pad">
      @if (projectsLoading() || loading()) {
        <div class="skeleton line" style="width: 55%;"></div>
        <div class="skeleton line" style="width: 70%;"></div>
        <div class="skeleton line" style="width: 40%;"></div>
      } @else if (projects().length === 0) {
        <app-empty-state
          icon="◷"
          title="No accessible projects"
          message="Activity logs are scoped to projects you can access."
        />
      } @else if (!selectedProjectId()) {
        <app-empty-state icon="◷" title="Select a project" message="Choose a project to view its activity." />
      } @else {
        <app-activity-timeline [activities]="activities()"></app-activity-timeline>
      }
    </section>
  `,
})
export class ActivityPage implements OnInit {
  private readonly activityService = inject(ActivityService);
  private readonly projectService = inject(ProjectService);
  private readonly route = inject(ActivatedRoute);

  readonly projects = signal<ProjectResponse[]>([]);
  readonly projectsLoading = signal(true);
  readonly projectsError = signal('');
  readonly selectedProjectId = signal('');
  readonly activities = signal<ActivityLogResponse[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    void this.loadProjects();
  }

  async loadProjects(): Promise<void> {
    this.projectsLoading.set(true);
    this.projectsError.set('');
    try {
      const projects = await firstValueFrom(
        collectAllPages((page) => this.projectService.search({ page, size: 100 })),
      );
      this.projects.set(projects.items);
      this.projectsLoading.set(false);
      if (projects.items.length === 0) {
        this.selectedProjectId.set('');
        return;
      }
      const requested = this.route.snapshot.queryParamMap.get('projectId');
      const selected =
        requested && projects.items.some((project) => project.id === requested)
          ? requested
          : projects.items[0].id;
      this.selectedProjectId.set(selected);
      this.loadActivity();
    } catch (error: unknown) {
      this.projects.set([]);
      this.projectsLoading.set(false);
      this.projectsError.set(apiErrorMessage(error, 'Could not load accessible projects.'));
    }
  }

  loadActivity(): void {
    const projectId = this.selectedProjectId();
    if (!projectId) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.activityService.projectActivity(projectId).subscribe({
      next: (activities) => {
        this.activities.set(activities);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.activities.set([]);
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Could not load project activity.'));
      },
    });
  }

  onProjectChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedProjectId.set(value);
    this.loadActivity();
  }
}
