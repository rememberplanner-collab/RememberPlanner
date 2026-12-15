import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthStorage } from './auth-storage';

export const authGuard: CanActivateFn = () => {
  if (inject(AuthStorage).isAuthenticated()) return true;

  return inject(Router).createUrlTree(['/login']);
};
