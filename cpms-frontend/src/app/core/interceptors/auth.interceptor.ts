import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../services/session.service';

const API_URL = environment.apiBaseUrl;

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);
  const router = inject(Router);

  const isCpmsApi = request.url.startsWith(API_URL);
  const isLoginRequest = request.url.endsWith('/auth/login');
  const token = session.token();

  const authorized =
    isCpmsApi && !isLoginRequest && token
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(authorized).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && isCpmsApi && !isLoginRequest) {
        session.clear();
        const currentUrl = router.url;
        if (!currentUrl.startsWith('/login')) {
          void router.navigate(['/login'], {
            queryParams:
              currentUrl && currentUrl !== '/'
                ? { returnUrl: currentUrl }
                : {},
          });
        }
      }
      return throwError(() => error);
    }),
  );
};
