import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs/operators';
import { ApiService } from '../../core/api.service';
import { AuthStorage } from '../../core/auth-storage';

@Component({
  selector: 'app-confirm-email',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="confirm-shell">
      <section class="confirm-card">
        <div class="brand">Rê.Member</div>
        <h1>Confirme seu e-mail 💚</h1>
        <p class="intro">
          Enviamos um código de 6 dígitos para
          <strong>{{ email || 'seu e-mail' }}</strong>.
        </p>

        <form (ngSubmit)="submit()" novalidate>
          <label for="code">Código de confirmação</label>
          <input
            id="code"
            name="code"
            [(ngModel)]="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            placeholder="000000"
            (input)="normalizeCode()"
          />

          @if (error) {
            <p class="error">{{ error }}</p>
          }

          @if (message) {
            <p class="message">{{ message }}</p>
          }

          <button class="primary" type="submit" [disabled]="loading || code.length !== 6">
            {{ loading ? 'Confirmando...' : 'Confirmar e continuar' }}
          </button>
        </form>

        <button class="link" type="button" (click)="resend()" [disabled]="resendLoading">
          {{ resendLoading ? 'Reenviando...' : 'Não recebeu? Reenviar código' }}
        </button>

        <button class="link muted" type="button" (click)="backToLogin()">
          Voltar para o login
        </button>
      </section>
    </main>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      background: #eef3ef;
      color: #334044;
      font-family: Arial, sans-serif;
    }

    .confirm-shell {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      box-sizing: border-box;
    }

    .confirm-card {
      width: min(100%, 460px);
      background: #fff;
      border-radius: 24px;
      padding: 32px;
      box-sizing: border-box;
      box-shadow: 0 18px 50px rgba(53, 78, 66, .12);
      text-align: center;
    }

    .brand {
      color: #527b68;
      font-size: 1.05rem;
      font-weight: 800;
      letter-spacing: .04em;
      margin-bottom: 10px;
    }

    h1 {
      margin: 0 0 12px;
      color: #527b68;
      font-size: clamp(1.6rem, 5vw, 2rem);
    }

    .intro {
      margin: 0 0 24px;
      line-height: 1.55;
      color: #66716d;
    }

    label {
      display: block;
      text-align: left;
      font-weight: 700;
      margin-bottom: 8px;
    }

    input {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #cbd7d0;
      border-radius: 14px;
      padding: 14px 16px;
      font-size: 1.7rem;
      text-align: center;
      letter-spacing: .35em;
      outline: none;
    }

    input:focus {
      border-color: #527b68;
      box-shadow: 0 0 0 3px rgba(82, 123, 104, .12);
    }

    .primary {
      width: 100%;
      margin-top: 18px;
      border: 0;
      border-radius: 14px;
      padding: 14px 18px;
      background: #527b68;
      color: #fff;
      font-weight: 800;
      font-size: 1rem;
      cursor: pointer;
    }

    .primary:disabled,
    .link:disabled {
      opacity: .6;
      cursor: default;
    }

    .link {
      width: 100%;
      border: 0;
      background: transparent;
      color: #527b68;
      font-weight: 700;
      padding: 12px 6px 0;
      cursor: pointer;
    }

    .link.muted {
      color: #7b8581;
      font-weight: 600;
    }

    .error {
      color: #b23a3a;
      margin: 12px 0 0;
    }

    .message {
      color: #527b68;
      margin: 12px 0 0;
    }
  `]
})
export class ConfirmEmail {
  private api = inject(ApiService);
  private authStorage = inject(AuthStorage);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  token = typeof window !== 'undefined'
    ? window.sessionStorage.getItem('remember-verification-token') || ''
    : '';

  email = typeof window !== 'undefined'
    ? window.sessionStorage.getItem('remember-verification-email') || ''
    : '';

  code = '';
  private rememberMe = typeof window === 'undefined'
    ? true
    : window.sessionStorage.getItem('remember-verification-remember') !== 'false';
  loading = false;
  resendLoading = false;
  error = '';
  message = '';

  constructor() {
    if (!this.token && typeof window !== 'undefined') {
      queueMicrotask(() => this.router.navigateByUrl('/login'));
    }
  }

  normalizeCode() {
    this.code = this.code.replace(/\D/g, '').slice(0, 6);
  }

  submit() {
    if (this.loading || this.code.length !== 6 || !this.token) return;

    this.error = '';
    this.message = '';
    this.loading = true;

    this.api.verifyEmail(this.token, this.code, this.rememberMe).pipe(
      timeout(10000),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: result => {
        if (!result.authenticated || !result.token || !result.user) {
          this.error = 'Não foi possível confirmar o e-mail.';
          return;
        }

        this.authStorage.saveSession(result.token, result.user, this.rememberMe);
        window.sessionStorage.removeItem('remember-verification-token');
        window.sessionStorage.removeItem('remember-verification-email');
        window.sessionStorage.removeItem('remember-verification-remember');

        this.router.navigateByUrl('/today');
      },
      error: error => {
        const code = error?.error?.message;
        this.error = code === 'VERIFICATION_CODE_EXPIRED'
          ? 'Esse código expirou. Clique em reenviar código.'
          : code === 'VERIFICATION_ATTEMPTS_EXCEEDED'
            ? 'Muitas tentativas. Reenvie um novo código.'
            : 'Código inválido. Confira os 6 números e tente novamente.';
      }
    });
  }

  resend() {
    if (this.resendLoading || !this.token) return;

    this.error = '';
    this.message = '';
    this.resendLoading = true;

    this.api.resendEmailVerification(this.token).pipe(
      timeout(10000),
      finalize(() => {
        this.resendLoading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: result => {
        if (result.verificationToken) {
          this.token = result.verificationToken;
          window.sessionStorage.setItem('remember-verification-token', this.token);
        }
        if (result.email) {
          this.email = result.email;
          window.sessionStorage.setItem('remember-verification-email', this.email);
        }
        this.message = 'Novo código enviado. Confira seu e-mail.';
      },
      error: error => {
        if (error?.status === 429) {
          const seconds = error?.error?.retryAfterSeconds;
          this.error = seconds
            ? `Aguarde ${seconds} segundos para reenviar.`
            : 'Aguarde um pouco antes de reenviar.';
          return;
        }

        this.error = error?.error?.message === 'EMAIL_SEND_FAILED'
          ? 'Não conseguimos enviar o e-mail agora. Tente novamente.'
          : 'Não foi possível reenviar o código.';
      }
    });
  }

  backToLogin() {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('remember-verification-token');
      window.sessionStorage.removeItem('remember-verification-email');
      window.sessionStorage.removeItem('remember-verification-remember');
    }
    this.router.navigateByUrl('/login');
  }
}
