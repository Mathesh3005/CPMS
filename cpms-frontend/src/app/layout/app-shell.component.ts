import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  OnInit,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { NotificationResponse, Role } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { NotificationService } from '../core/services/notification.service';
import { SessionService } from '../core/services/session.service';
import { ToastService } from '../core/services/toast.service';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog.component';
import { ToastContainerComponent } from '../shared/components/toast-container.component';
import { humanize, initials, shortId, timeAgo } from '../shared/utils/format.util';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles?: readonly Role[];
}

interface Breadcrumb {
  label: string;
  link: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: '⊞' },
  { label: 'Employees', path: '/employees', icon: '♙', roles: ['ADMIN', 'PROJECT_MANAGER'] },
  { label: 'Teams', path: '/teams', icon: '◉' },
  { label: 'Projects', path: '/projects', icon: '◈' },
  { label: 'Tasks', path: '/tasks', icon: '✓' },
  { label: 'Activity', path: '/activity', icon: '◒' },
  { label: 'Reports', path: '/reports', icon: '▤' },
  { label: 'Notifications', path: '/notifications', icon: '♧' },
];

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  employees: 'Employees',
  teams: 'Teams',
  projects: 'Projects',
  tasks: 'Tasks',
  activity: 'Activity',
  reports: 'Reports',
  notifications: 'Notifications',
  unauthorized: 'Unauthorized',
};

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ToastContainerComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="app-shell">
      @if (mobileOpen()) {
        <div class="sidebar-backdrop" (click)="mobileOpen.set(false)"></div>
      }

      <aside class="sidebar" [class.open]="mobileOpen()">
        <div class="sidebar-brand"><span>◈</span> CPMS</div>
        <div class="workspace">
          <span class="avatar navy">C</span>
          <span class="workspace-text">
            <b>CPMS Workspace</b>
            <small>Enterprise project management</small>
          </span>
        </div>

        <nav class="sidebar-nav" aria-label="Workspace navigation">
          @for (item of navItems(); track item.path) {
            <a
              class="nav-item"
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.path === '/dashboard' }"
              (click)="mobileOpen.set(false)"
            >
              <span class="nav-icon" aria-hidden="true">{{ item.icon }}</span>
              {{ item.label }}
              @if (item.path === '/notifications' && notifications.unread() > 0) {
                <em class="nav-count">{{ notifications.unread() }}</em>
              }
            </a>
          }
        </nav>

        <div class="sidebar-spacer"></div>

        <div class="sidebar-note">
          <span>✦</span>
          <b>Live workspace data</b>
          <small>Every metric is loaded from the CPMS API and scoped to your role.</small>
        </div>

        <div class="sidebar-footer">
          <div class="profile">
            <span class="avatar orange">{{ userInitials() }}</span>
            <span class="profile-text">
              <b>{{ userEmail() }}</b>
              <small>{{ roleLabel() }}</small>
            </span>
          </div>
          <button class="logout-btn" type="button" (click)="logout()">Sign out</button>
        </div>
      </aside>

      <div class="content-area">
        <header class="topbar">
          <button
            class="icon-btn mobile-menu-btn"
            type="button"
            aria-label="Toggle navigation"
            (click)="mobileOpen.set(!mobileOpen())"
          >
            ☰
          </button>

          <div class="crumb">
            @for (crumb of breadcrumbs(); track crumb.link; let last = $last) {
              @if (!last) {
                <a [routerLink]="crumb.link">{{ crumb.label }}</a>
                <b>/</b>
              } @else {
                <strong>{{ crumb.label }}</strong>
              }
            }
          </div>

          <div class="top-actions">
            <form class="search" (submit)="onGlobalSearch($event)">
              <span aria-hidden="true">⌕</span>
              <input
                name="globalSearch"
                [value]="searchTerm()"
                (input)="searchTerm.set($any($event.target).value)"
                aria-label="Search projects"
                placeholder="Search projects..."
              />
              <kbd>↵</kbd>
            </form>

            <button
              class="icon-btn"
              type="button"
              aria-label="Notifications"
              [attr.aria-expanded]="notifOpen()"
              (click)="toggleNotifications()"
            >
              ♧
              @if (notifications.unread() > 0) {
                <span class="notif-badge">{{ unreadBadge() }}</span>
              }
            </button>

            <div class="top-user">
              <span class="avatar orange">{{ userInitials() }}</span>
              <span class="top-user-text">
                <b>{{ userEmail() }}</b>
                <small>{{ roleLabel() }}</small>
              </span>
            </div>
          </div>
        </header>

        @if (notifOpen()) {
          <div class="notif-pop" role="dialog" aria-label="Recent notifications">
            <div class="notif-pop-head">
              <b>Notifications</b>
              <button type="button" class="icon-btn" aria-label="Close notifications" (click)="notifOpen.set(false)">
                ×
              </button>
            </div>
            <div class="notif-list">
              @if (loadingRecent()) {
                <div class="notif-empty">Loading notifications…</div>
              } @else if (recent().length === 0) {
                <div class="notif-empty">You have no notifications.</div>
              } @else {
                @for (item of recent(); track item.id) {
                  <button
                    type="button"
                    class="notif-item"
                    [class.unread]="!item.read"
                    (click)="openNotification(item)"
                  >
                    <span class="notif-dot" [class.read]="item.read"></span>
                    <span>
                      <b>{{ item.title }}</b>
                      <p>{{ item.message }}</p>
                      <small>{{ timeAgo(item.createdAt) }}</small>
                    </span>
                  </button>
                }
              }
            </div>
            <div class="notif-foot">
              <button type="button" class="btn-link" (click)="markAllRead()">Mark all read</button>
              <a class="btn-link" routerLink="/notifications" (click)="notifOpen.set(false)">View all →</a>
            </div>
          </div>
        }

        <main class="page">
          <router-outlet></router-outlet>
        </main>

        <footer class="app-footer">
          <span>CPMS · Enterprise project management</span>
          <span>Signed in as {{ userEmail() }} · {{ roleLabel() }}</span>
        </footer>
      </div>

      <app-toast-container></app-toast-container>
      <app-confirm-dialog></app-confirm-dialog>
    </div>
  `,
})
export class AppShellComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly toasts = inject(ToastService);
  readonly notifications = inject(NotificationService);

  readonly mobileOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly loadingRecent = signal(false);
  readonly recent = signal<NotificationResponse[]>([]);
  readonly searchTerm = signal('');

  readonly navItems = computed(() => {
    const role = this.session.role();
    return NAV_ITEMS.filter((item) => !item.roles || (role !== null && item.roles.includes(role)));
  });

  readonly userEmail = computed(() => this.session.user()?.email ?? 'Signed out');
  readonly roleLabel = computed(() => humanize(this.session.role()));
  readonly userInitials = computed(() => initials(this.session.user()?.email));
  readonly unreadBadge = computed(() => {
    const count = this.notifications.unread();
    return count > 99 ? '99+' : String(count);
  });

  private readonly urlSignal = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly breadcrumbs = computed<Breadcrumb[]>(() => this.buildBreadcrumbs(this.urlSignal()));

  protected readonly humanize = humanize;
  protected readonly timeAgo = timeAgo;

  ngOnInit(): void {
    this.refreshUnread();
  }

  toggleNotifications(): void {
    const next = !this.notifOpen();
    this.notifOpen.set(next);
    if (next) {
      this.loadRecent();
    }
  }

  loadRecent(): void {
    this.loadingRecent.set(true);
    this.notifications.list({ page: 0, size: 5 }).subscribe({
      next: (page) => {
        this.recent.set(page.content);
        this.loadingRecent.set(false);
      },
      error: () => {
        this.loadingRecent.set(false);
        this.toasts.error('Could not load notifications.');
      },
    });
    this.refreshUnread();
  }

  openNotification(item: NotificationResponse): void {
    if (!item.read) {
      this.notifications.markRead(item.id).subscribe({
        next: () => this.refreshUnread(),
        error: () => this.refreshUnread(),
      });
    }
    this.notifOpen.set(false);
    const path = this.resourcePath(item);
    if (path) {
      void this.router.navigateByUrl(path);
    }
  }

  markAllRead(): void {
    this.notifications.markAllRead().subscribe({
      next: (response) => {
        this.toasts.success(
          response.updatedCount > 0
            ? `${response.updatedCount} notification(s) marked as read.`
            : 'No unread notifications.',
        );
        this.loadRecent();
      },
      error: () => this.toasts.error('Could not mark notifications as read.'),
    });
  }

  onGlobalSearch(event: Event): void {
    event.preventDefault();
    const term = this.searchTerm().trim();
    void this.router.navigate(['/projects'], {
      queryParams: term ? { q: term } : {},
    });
  }

  logout(): void {
    this.auth.logout();
    this.mobileOpen.set(false);
    void this.router.navigate(['/login']);
  }

  private refreshUnread(): void {
    this.notifications.fetchUnreadCount().subscribe({
      error: () => {
        /* unread badge is best-effort */
      },
    });
  }

  private resourcePath(item: NotificationResponse): string | null {
    if (!item.resourceId) {
      return null;
    }
    switch (item.resourceType) {
      case 'PROJECT':
        return `/projects/${item.resourceId}`;
      case 'TASK':
        return `/tasks/${item.resourceId}`;
      case 'EMPLOYEE':
        return `/employees/${item.resourceId}`;
      case 'TEAM':
        return `/teams/${item.resourceId}`;
      default:
        return null;
    }
  }

  private buildBreadcrumbs(url: string): Breadcrumb[] {
    const path = url.split('?')[0].split('#')[0];
    const segments = path.split('/').filter(Boolean);
    const crumbs: Breadcrumb[] = [{ label: 'Workspace', link: '/dashboard' }];
    let accumulated = '';
    for (const segment of segments) {
      accumulated += `/${segment}`;
      const isId = segment.length >= 20;
      crumbs.push({
        label: isId ? shortId(segment) : (LABELS[segment] ?? humanize(segment)),
        link: accumulated,
      });
    }
    return crumbs;
  }
}
