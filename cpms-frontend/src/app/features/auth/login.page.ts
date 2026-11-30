import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/services/api-error.util';
import { SpinnerComponent } from '../../shared/components/spinner.component';

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SpinnerComponent],
  template: `
    <div class="auth-page">
      <section class="auth-brand">
        <div class="auth-logo"><span>◈</span> CPMS</div>
        <div class="auth-copy">
          <h1>One workspace for every project, team and task.</h1>
          <p>
            CPMS keeps delivery visible: projects, assignments, task progress and activity are
            all backed by your organization's live API.
          </p>
          <div class="auth-points">
            <div><span>✓</span> Role-aware project and team management</div>
            <div><span>✓</span> Task assignment and workflow tracking</div>
            <div><span>✓</span> Notifications and project activity timelines</div>
          </div>
        </div>
        <div class="auth-foot">Secure JWT authentication · Spring Boot API</div>
      </section>

      <section class="auth-panel">
        <div class="auth-form-card">
          <h2>Welcome back</h2>
          <p>Sign in with your CPMS account to continue.</p>

          @if (error()) {
            <div class="alert alert-error" role="alert" style="margin-top: 18px;">
              <span aria-hidden="true">!</span>
              <span>{{ error() }}</span>
            </div>
          }

          <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="email">Email address</label>
              <input
                id="email"
                type="email"
                autocomplete="username"
                formControlName="email"
                placeholder="you@company.com"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="field-error">
                  @if (form.controls.email.errors?.['required']) {
                    Email is required.
                  } @else if (form.controls.email.errors?.['email']) {
                    Enter a valid email address.
                  } @else if (form.controls.email.errors?.['maxlength']) {
                    Email is too long.
                  }
                </span>
              }
            </div>

            <div class="field">
              <label for="password">Password</label>
              <div class="password-wrap">
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  formControlName="password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  class="password-toggle"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                >
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="field-error">
                  @if (form.controls.password.errors?.['required']) {
                    Password is required.
                  } @else if (form.controls.password.errors?.['maxlength']) {
                    Password cannot exceed 72 characters.
                  }
                </span>
              }
            </div>

            <button class="btn btn-primary auth-submit" type="submit" [disabled]="loading()">
              @if (loading()) {
                <app-spinner></app-spinner>
                Signing in…
              } @else {
                Sign in
              }
            </button>
          </form>

          <p class="auth-api-note">API: {{ apiBaseUrl }}</p>
        </div>
      </section>
    </div>
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly apiBaseUrl = environment.apiBaseUrl;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  submit(): void {
    if (this.loading()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        const requested = this.route.snapshot.queryParamMap.get('returnUrl');
        const target = requested && requested.startsWith('/') ? requested : '/dashboard';
        void this.router.navigateByUrl(target);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Unable to sign in. Please try again.'));
      },
    });
  }
}
