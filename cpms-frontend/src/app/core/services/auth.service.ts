import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, Role } from '../models';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  readonly user = this.session.user;
  readonly role = this.session.role;
  readonly isAuthenticated = this.session.isAuthenticated;

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/login`, request)
      .pipe(tap((response) => this.session.setSession(response)));
  }

  logout(): void {
    this.session.clear();
  }

  hasAnyRole(...roles: Role[]): boolean {
    return this.session.hasAnyRole(...roles);
  }
}
