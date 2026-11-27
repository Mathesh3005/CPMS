import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

const API_URL = environment.apiBaseUrl;

/** Adds an existing CPMS session token to API requests without exposing it to templates. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = sessionStorage.getItem('cpms_access_token');
  if (!token || !req.url.startsWith(API_URL) || req.url.endsWith('/auth/login')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
