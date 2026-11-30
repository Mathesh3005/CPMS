import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { AppShellComponent } from './layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'employees',
        canActivate: [roleGuard('ADMIN', 'PROJECT_MANAGER')],
        loadComponent: () =>
          import('./features/employees/employee-list.page').then((m) => m.EmployeeListPage),
      },
      {
        path: 'employees/:id',
        loadComponent: () =>
          import('./features/employees/employee-detail.page').then((m) => m.EmployeeDetailPage),
      },
      {
        path: 'teams',
        loadComponent: () => import('./features/teams/team-list.page').then((m) => m.TeamListPage),
      },
      {
        path: 'teams/:id',
        loadComponent: () =>
          import('./features/teams/team-detail.page').then((m) => m.TeamDetailPage),
      },
      {
        path: 'projects',
        loadComponent: () =>
          import('./features/projects/project-list.page').then((m) => m.ProjectListPage),
      },
      {
        path: 'projects/:id',
        loadComponent: () =>
          import('./features/projects/project-detail.page').then((m) => m.ProjectDetailPage),
      },
      {
        path: 'tasks',
        loadComponent: () => import('./features/tasks/task-list.page').then((m) => m.TaskListPage),
      },
      {
        path: 'tasks/:id',
        loadComponent: () =>
          import('./features/tasks/task-detail.page').then((m) => m.TaskDetailPage),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/notifications/notification-list.page').then(
            (m) => m.NotificationListPage,
          ),
      },
      {
        path: 'activity',
        loadComponent: () =>
          import('./features/activity/activity.page').then((m) => m.ActivityPage),
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'unauthorized',
        loadComponent: () =>
          import('./features/errors/unauthorized.page').then((m) => m.UnauthorizedPage),
      },
      {
        path: '**',
        loadComponent: () => import('./features/errors/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
