import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PageResponse,
  TaskCreateRequest,
  TaskPriority,
  TaskQuery,
  TaskResponse,
  TaskStatus,
  TaskUpdateRequest,
} from '../models';
import { buildParams } from '../../shared/utils/http-params.util';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/tasks`;

  search(query: TaskQuery = {}): Observable<PageResponse<TaskResponse>> {
    const params = buildParams({
      projectId: query.projectId,
      status: query.status,
      priority: query.priority,
      assigneeId: query.assigneeId,
      q: query.q,
      page: query.page ?? 0,
      size: query.size ?? 20,
    });
    return this.http.get<PageResponse<TaskResponse>>(this.baseUrl, { params });
  }

  get(id: string): Observable<TaskResponse> {
    return this.http.get<TaskResponse>(`${this.baseUrl}/${id}`);
  }

  create(request: TaskCreateRequest): Observable<TaskResponse> {
    return this.http.post<TaskResponse>(this.baseUrl, request);
  }

  update(id: string, request: TaskUpdateRequest): Observable<TaskResponse> {
    return this.http.put<TaskResponse>(`${this.baseUrl}/${id}`, request);
  }

  updateStatus(id: string, status: TaskStatus): Observable<TaskResponse> {
    return this.http.patch<TaskResponse>(`${this.baseUrl}/${id}/status`, { status });
  }

  updatePriority(id: string, priority: TaskPriority): Observable<TaskResponse> {
    return this.http.patch<TaskResponse>(`${this.baseUrl}/${id}/priority`, { priority });
  }

  assign(id: string, employeeId: string): Observable<TaskResponse> {
    return this.http.put<TaskResponse>(`${this.baseUrl}/${id}/assignee`, { employeeId });
  }

  unassign(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}/assignee`);
  }
}
