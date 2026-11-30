import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActivityLogResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  projectActivity(projectId: string): Observable<ActivityLogResponse[]> {
    return this.http.get<ActivityLogResponse[]>(
      `${environment.apiBaseUrl}/projects/${projectId}/activity`,
    );
  }
}
