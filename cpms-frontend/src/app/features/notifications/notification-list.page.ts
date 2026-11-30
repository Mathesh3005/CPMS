import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationResponse, PageResponse } from '../../core/models';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { NotificationService } from '../../core/services/notification.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { humanize, timeAgo } from '../../shared/utils/format.util';

@Component({
  selector: 'app-notification-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageHeaderComponent, PaginationComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Inbox"
      title="Notifications"
      subtitle="Assignment and project events targeted to your account. All notifications are stored server-side."
    >
      <button
        type="button"
        class="btn"
        [disabled]="markingAll() || unread() === 0"
        (click)="markAllRead()"
      >
        {{ markingAll() ? 'Working…' : 'Mark all read' }}
      </button>
    </app-page-header>

    <div class="filter-bar">
      <div class="segmented" role="group" aria-label="Notification filter">
        <button type="button" [class.active]="!unreadOnly()" (click)="setUnreadOnly(false)">All</button>
        <button type="button" [class.active]="unreadOnly()" (click)="setUnreadOnly(true)">
          Unread ({{ unread() }})
        </button>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error" style="margin-bottom: 14px;">
        <span aria-hidden="true">!</span>
        <span class="grow">{{ error() }}</span>
        <button type="button" class="btn btn-sm" (click)="load()">Retry</button>
      </div>
    }

    <section class="card">
      @if (loading()) {
        <div class="card-pad">
          <div class="skeleton line" style="width: 55%;"></div>
          <div class="skeleton line" style="width: 75%;"></div>
          <div class="skeleton line" style="width: 40%;"></div>
        </div>
      } @else if (data() && data()!.content.length === 0) {
        <app-empty-state
          icon="◔"
          title="No notifications"
          message="You are all caught up. New assignments and project events will appear here."
        />
      } @else if (data(); as page) {
        @for (notification of page.content; track notification.id) {
          <article class="list-row notification-row" [class.unread]="!notification.read">
            <span class="notification-dot" [class.on]="!notification.read" aria-hidden="true"></span>
            <div class="list-main">
              <div class="row" style="gap: 8px; flex-wrap: wrap; align-items: center;">
                <b>{{ notification.title }}</b>
                <span class="chip">{{ humanize(notification.resourceType) }}</span>
              </div>
              <p style="margin: 4px 0 2px;">{{ notification.message }}</p>
              <small>{{ timeAgo(notification.createdAt) }} · {{ humanize(notification.type) }}</small>
            </div>
            <div class="row-actions">
              @if (notification.resourceId && notification.resourceType === 'TASK') {
                <a class="btn btn-sm" [routerLink]="['/tasks', notification.resourceId]">Open</a>
              } @else if (notification.resourceId && notification.resourceType === 'PROJECT') {
                <a class="btn btn-sm" [routerLink]="['/projects', notification.resourceId]">Open</a>
              } @else if (notification.resourceId && notification.resourceType === 'EMPLOYEE') {
                <a class="btn btn-sm" [routerLink]="['/employees', notification.resourceId]">Open</a>
              }
              @if (!notification.read) {
                <button type="button" class="btn btn-sm" (click)="markRead(notification)">Mark read</button>
              }
            </div>
          </article>
        }
        <app-pagination
          [page]="page.page"
          [totalPages]="page.totalPages"
          [totalElements]="page.totalElements"
          [pageSize]="page.size"
          (pageChange)="onPageChange($event)"
        ></app-pagination>
      }
    </section>
  `,
})
export class NotificationListPage implements OnInit {
  private readonly notificationService = inject(NotificationService);
  private readonly toasts = inject(ToastService);

  readonly data = signal<PageResponse<NotificationResponse> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly unreadOnly = signal(false);
  readonly page = signal(0);
  readonly markingAll = signal(false);
  readonly size = 20;
  readonly unread = this.notificationService.unread;

  protected readonly humanize = humanize;
  protected readonly timeAgo = timeAgo;

  ngOnInit(): void {
    this.notificationService.fetchUnreadCount().subscribe({ error: () => undefined });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.notificationService
      .list({ unreadOnly: this.unreadOnly(), page: this.page(), size: this.size })
      .subscribe({
        next: (page) => {
          this.data.set(page);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.data.set(null);
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, 'Could not load notifications.'));
        },
      });
  }

  setUnreadOnly(value: boolean): void {
    if (this.unreadOnly() === value) {
      return;
    }
    this.unreadOnly.set(value);
    this.page.set(0);
    this.load();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  markRead(notification: NotificationResponse): void {
    this.notificationService.markRead(notification.id).subscribe({
      next: () => {
        if (this.unreadOnly()) {
          this.load();
          return;
        }
        this.data.update((page) =>
          page
            ? {
                ...page,
                content: page.content.map((item) =>
                  item.id === notification.id ? { ...item, read: true, readAt: new Date().toISOString() } : item,
                ),
              }
            : page,
        );
      },
      error: (error: unknown) => this.toasts.error(apiErrorMessage(error, 'Could not mark the notification as read.')),
    });
  }

  markAllRead(): void {
    if (this.markingAll() || this.unread() === 0) {
      return;
    }
    this.markingAll.set(true);
    this.notificationService.markAllRead().subscribe({
      next: (response) => {
        this.markingAll.set(false);
        this.toasts.success(`${response.updatedCount} notification(s) marked as read.`);
        this.load();
      },
      error: (error: unknown) => {
        this.markingAll.set(false);
        this.toasts.error(apiErrorMessage(error, 'Could not mark notifications as read.'));
      },
    });
  }
}
