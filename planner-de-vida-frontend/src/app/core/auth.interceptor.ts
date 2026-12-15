import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStorage } from './auth-storage';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const publicAuthPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/google',
    '/api/auth/email/verify',
    '/api/auth/email/resend'
  ];
  if (publicAuthPaths.some(path => req.url.includes(path))) {
    return next(req);
  }

  if (typeof window === 'undefined') return next(req);

  const router = inject(Router);
  const authStorage = inject(AuthStorage);
  const token = authStorage.getToken();
  const request = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        authStorage.clearSession();
        router.navigateByUrl('/login');
      }

      return throwError(() => error);
    })
  );
};
