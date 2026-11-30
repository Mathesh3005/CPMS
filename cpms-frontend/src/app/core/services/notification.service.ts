import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  MarkAllReadResponse,
  NotificationResponse,
  PageResponse,
  UnreadCountResponse,
} from '../models';
import { buildParams } from '../../shared/utils/http-params.util';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/notifications`;
  private readonly unreadSignal = signal<number>(0);
  readonly unread = this.unreadSignal.asReadonly();

  list(options: { unreadOnly?: boolean; page?: number; size?: number } = {}): Observable<
    PageResponse<NotificationResponse>
  > {
    const params = buildParams({
      unreadOnly: options.unreadOnly ?? false,
      page: options.page ?? 0,
      size: options.size ?? 20,
    });
    return this.http.get<PageResponse<NotificationResponse>>(this.baseUrl, { params });
  }

  fetchUnreadCount(): Observable<UnreadCountResponse> {
    return this.http
      .get<UnreadCountResponse>(`${this.baseUrl}/unread-count`)
      .pipe(tap((response) => this.unreadSignal.set(response.unreadCount)));
  }

  markRead(id: string): Observable<NotificationResponse> {
    return this.http
      .patch<NotificationResponse>(`${this.baseUrl}/${id}/read`, null)
      .pipe(
        tap((response) => {
          if (response.read) {
            this.unreadSignal.update((count) => Math.max(0, count - 1));
          }
        }),
      );
  }

  markAllRead(): Observable<MarkAllReadResponse> {
    return this.http
      .patch<MarkAllReadResponse>(`${this.baseUrl}/read-all`, null)
      .pipe(tap(() => this.unreadSignal.set(0)));
  }
}
