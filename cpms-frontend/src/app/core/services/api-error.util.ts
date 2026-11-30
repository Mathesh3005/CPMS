import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorResponse } from '../models';

function asErrorBody(error: HttpErrorResponse): Partial<ApiErrorResponse> | null {
  const body: unknown = error.error;
  if (body && typeof body === 'object' && 'message' in body) {
    return body as Partial<ApiErrorResponse>;
  }
  return null;
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof HttpErrorResponse) {
    const body = asErrorBody(error);
    if (body && typeof body.message === 'string' && body.message.trim().length > 0) {
      return body.message;
    }
    if (typeof error.error === 'string' && error.error.trim().length > 0) {
      return error.error;
    }
    switch (error.status) {
      case 0:
        return 'Cannot reach the CPMS API. Verify the backend is running and CORS allows this origin.';
      case 400:
        return 'The request was rejected. Check the submitted values.';
      case 401:
        return 'Your session is invalid or has expired. Please sign in again.';
      case 403:
        return 'You do not have permission to perform this action.';
      case 404:
        return 'The requested resource was not found or is not accessible.';
      case 409:
        return 'This action conflicts with the current state.';
      default:
        if (error.status >= 500) {
          return 'The server encountered an error. Please try again later.';
        }
    }
  }
  return fallback;
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof HttpErrorResponse) {
    const body = asErrorBody(error);
    if (body?.details && typeof body.details === 'object') {
      return body.details;
    }
  }
  return {};
}
