import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface PageResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; first: boolean; last: boolean; }
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export interface ProjectResponse { id: string; projectCode: string; name: string; description: string | null; managerId: string; status: ProjectStatus; priority: ProjectPriority; startDate: string | null; endDate: string | null; repositoryUrl: string | null; archivedAt: string | null; createdAt: string; updatedAt: string; }
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = environment.apiBaseUrl;
  constructor(private readonly http: HttpClient) {}
  projects(query = '', page = 0) {
    let params = new HttpParams().set('page', page).set('size', 20);
    if (query.trim()) params = params.set('q', query.trim());
    return this.http.get<PageResponse<ProjectResponse>>(`${this.baseUrl}/projects`, { params });
  }
}
