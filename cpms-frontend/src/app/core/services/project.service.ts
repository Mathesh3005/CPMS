import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PageResponse,
  ProjectMemberResponse,
  ProjectQuery,
  ProjectRequest,
  ProjectResponse,
  ProjectStatus,
  ProjectTeamResponse,
} from '../models';
import { buildParams } from '../../shared/utils/http-params.util';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/projects`;

  search(query: ProjectQuery = {}): Observable<PageResponse<ProjectResponse>> {
    const params = buildParams({
      q: query.q,
      status: query.status,
      priority: query.priority,
      managerId: query.managerId,
      page: query.page ?? 0,
      size: query.size ?? 20,
    });
    return this.http.get<PageResponse<ProjectResponse>>(this.baseUrl, { params });
  }

  get(id: string): Observable<ProjectResponse> {
    return this.http.get<ProjectResponse>(`${this.baseUrl}/${id}`);
  }

  create(request: ProjectRequest): Observable<ProjectResponse> {
    return this.http.post<ProjectResponse>(this.baseUrl, request);
  }

  update(id: string, request: ProjectRequest): Observable<ProjectResponse> {
    return this.http.put<ProjectResponse>(`${this.baseUrl}/${id}`, request);
  }

  updateStatus(id: string, status: ProjectStatus): Observable<ProjectResponse> {
    return this.http.patch<ProjectResponse>(`${this.baseUrl}/${id}/status`, { status });
  }

  archive(id: string): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/archive`, null);
  }

  members(projectId: string): Observable<ProjectMemberResponse[]> {
    return this.http.get<ProjectMemberResponse[]>(`${this.baseUrl}/${projectId}/members`);
  }

  addMember(projectId: string, employeeId: string): Observable<ProjectMemberResponse> {
    return this.http.post<ProjectMemberResponse>(
      `${this.baseUrl}/${projectId}/members/${employeeId}`,
      null,
    );
  }

  removeMember(projectId: string, employeeId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${projectId}/members/${employeeId}`);
  }

  teams(projectId: string): Observable<ProjectTeamResponse[]> {
    return this.http.get<ProjectTeamResponse[]>(`${this.baseUrl}/${projectId}/teams`);
  }

  addTeam(projectId: string, teamId: string): Observable<ProjectTeamResponse> {
    return this.http.post<ProjectTeamResponse>(
      `${this.baseUrl}/${projectId}/teams/${teamId}`,
      null,
    );
  }

  removeTeam(projectId: string, teamId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${projectId}/teams/${teamId}`);
  }
}
