import { Injectable } from '@angular/core';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class AuthStorage {
  saveSession(token: string, user: AuthUser, rememberMe: boolean): void {
    if (typeof window === 'undefined') return;

    this.clearSession();
    const storage = rememberMe ? window.localStorage : window.sessionStorage;
    storage.setItem('remember-auth', 'true');
    storage.setItem('remember-auth-token', token);
    storage.setItem('remember-user-email', user.email);
    storage.setItem('remember-user-name', user.name);
  }

  isAuthenticated(): boolean {
    return this.getValue('remember-auth') === 'true' && !!this.getToken();
  }

  getToken(): string | null {
    return this.getValue('remember-auth-token');
  }

  getUserName(): string | null {
    return this.getValue('remember-user-name');
  }

  clearSession(): void {
    if (typeof window === 'undefined') return;

    for (const storage of [window.localStorage, window.sessionStorage]) {
      storage.removeItem('remember-auth');
      storage.removeItem('remember-auth-token');
      storage.removeItem('remember-user-email');
      storage.removeItem('remember-user-name');
    }
  }

  private getValue(key: string): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  }
}
