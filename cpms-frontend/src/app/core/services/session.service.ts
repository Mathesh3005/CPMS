import { Injectable, computed, signal } from '@angular/core';
import { LoginResponse, Role, UserSummary } from '../models';

const TOKEN_KEY = 'cpms_access_token';
const USER_KEY = 'cpms_user';
const EXPIRY_KEY = 'cpms_token_expiry';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly tokenSignal = signal<string | null>(null);
  private readonly userSignal = signal<UserSummary | null>(null);
  private readonly expirySignal = signal<number>(0);

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(
    () =>
      this.tokenSignal() !== null &&
      this.userSignal() !== null &&
      this.expirySignal() > Date.now(),
  );
  readonly role = computed<Role | null>(() => this.userSignal()?.role ?? null);

  constructor() {
    this.restore();
  }

  setSession(response: LoginResponse): void {
    const expiresAt = Date.now() + response.expiresIn;
    sessionStorage.setItem(TOKEN_KEY, response.accessToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(response.user));
    sessionStorage.setItem(EXPIRY_KEY, String(expiresAt));
    this.tokenSignal.set(response.accessToken);
    this.userSignal.set(response.user);
    this.expirySignal.set(expiresAt);
  }

  clear(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(EXPIRY_KEY);
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    this.expirySignal.set(0);
  }

  hasAnyRole(...roles: Role[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }

  private restore(): void {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const rawUser = sessionStorage.getItem(USER_KEY);
    const expiry = Number(sessionStorage.getItem(EXPIRY_KEY) ?? '0');
    if (!token || !rawUser || !expiry || expiry <= Date.now()) {
      this.clear();
      return;
    }
    try {
      const user = JSON.parse(rawUser) as UserSummary;
      if (!user || typeof user.id !== 'string' || typeof user.role !== 'string') {
        this.clear();
        return;
      }
      this.tokenSignal.set(token);
      this.userSignal.set(user);
      this.expirySignal.set(expiry);
    } catch {
      this.clear();
    }
  }
}
