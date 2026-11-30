import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PageResponse,
  TeamMemberResponse,
  TeamQuery,
  TeamRequest,
  TeamResponse,
} from '../models';
import { buildParams } from '../../shared/utils/http-params.util';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/teams`;

  search(query: TeamQuery = {}): Observable<PageResponse<TeamResponse>> {
    const params = buildParams({
      q: query.q,
      active: query.active,
      page: query.page ?? 0,
      size: query.size ?? 20,
    });
    return this.http.get<PageResponse<TeamResponse>>(this.baseUrl, { params });
  }

  get(id: string): Observable<TeamResponse> {
    return this.http.get<TeamResponse>(`${this.baseUrl}/${id}`);
  }

  create(request: TeamRequest): Observable<TeamResponse> {
    return this.http.post<TeamResponse>(this.baseUrl, request);
  }

  update(id: string, request: TeamRequest): Observable<TeamResponse> {
    return this.http.put<TeamResponse>(`${this.baseUrl}/${id}`, request);
  }

  deactivate(id: string): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/deactivate`, null);
  }

  members(teamId: string): Observable<TeamMemberResponse[]> {
    return this.http.get<TeamMemberResponse[]>(`${this.baseUrl}/${teamId}/members`);
  }

  addMember(teamId: string, employeeId: string): Observable<TeamMemberResponse> {
    return this.http.post<TeamMemberResponse>(
      `${this.baseUrl}/${teamId}/members/${employeeId}`,
      null,
    );
  }

  removeMember(teamId: string, employeeId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${teamId}/members/${employeeId}`);
  }
}
