import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EmployeeQuery,
  EmployeeRequest,
  EmployeeResponse,
  PageResponse,
} from '../models';
import { buildParams } from '../../shared/utils/http-params.util';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/employees`;

  search(query: EmployeeQuery = {}): Observable<PageResponse<EmployeeResponse>> {
    const params = buildParams({
      q: query.q,
      department: query.department,
      designation: query.designation,
      status: query.status,
      page: query.page ?? 0,
      size: query.size ?? 20,
    });
    return this.http.get<PageResponse<EmployeeResponse>>(this.baseUrl, { params });
  }

  get(id: string): Observable<EmployeeResponse> {
    return this.http.get<EmployeeResponse>(`${this.baseUrl}/${id}`);
  }

  create(request: EmployeeRequest): Observable<EmployeeResponse> {
    return this.http.post<EmployeeResponse>(this.baseUrl, request);
  }

  update(id: string, request: EmployeeRequest): Observable<EmployeeResponse> {
    return this.http.put<EmployeeResponse>(`${this.baseUrl}/${id}`, request);
  }

  deactivate(id: string): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/deactivate`, null);
  }
}
