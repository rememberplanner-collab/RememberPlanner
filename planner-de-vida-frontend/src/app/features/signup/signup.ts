import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthStorage } from '../../core/auth-storage';
import { finalize, timeout } from 'rxjs/operators';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './signup.html',
  styleUrl: './signup.scss'
})
export class Signup implements AfterViewInit {
  private router = inject(Router);
  private api = inject(ApiService);
  private authStorage = inject(AuthStorage);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('googleButton', { static: false })
  googleButton?: ElementRef<HTMLDivElement>;

  googleLoading = false;
  googleAvailable = false;

  ngAfterViewInit() {
    this.setupGoogle();
  }

  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  loading = false;
  error = '';

  submit() {
    if (this.loading) return;

    const name = this.name.trim();
    const email = this.email.trim().toLowerCase();

    if (name.length < 2) {
      this.error = 'Digite seu nome.';
      return;
    }

    if (!email.includes('@')) {
      this.error = 'Digite um e-mail válido.';
      return;
    }

    if (this.password.length < 6) {
      this.error = 'A senha precisa ter pelo menos 6 caracteres.';
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.error = 'As senhas não conferem.';
      return;
    }

    this.error = '';
    this.loading = true;

    this.api.register(name, email, this.password).pipe(
      timeout(20000),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: result => {
        if (result.verificationRequired && result.verificationToken) {
          this.startEmailVerification(result.verificationToken, result.email || email);
          return;
        }

        if (!result.authenticated || !result.token || !result.user) {
          this.error = 'Não foi possível criar a conta.';
          return;
        }

        this.authStorage.saveSession(result.token, result.user, true);

        this.router.navigateByUrl('/today');
      },
      error: error => {
        const code = error?.error?.message;
        this.error = code === 'EMAIL_ALREADY_EXISTS'
          ? 'Já existe uma conta com esse e-mail.'
          : 'Não foi possível criar sua conta. Tente novamente.';
      }
    });
  }

  private setupGoogle() {
    this.api.googleConfig().subscribe({
      next: config => {
        this.googleAvailable = !!config.clientId;
        if (!config.clientId) return;
        this.waitForGoogle(config.clientId, 0);
      },
      error: () => {
        this.googleAvailable = false;
      }
    });
  }

  private waitForGoogle(clientId: string, attempt: number) {
    const googleApi = (window as any).google;
    if (googleApi?.accounts?.id && this.googleButton?.nativeElement) {
      googleApi.accounts.id.initialize({
        client_id: clientId,
        callback: (response: { credential: string }) => this.handleGoogleCredential(response.credential),
        ux_mode: 'popup'
      });

      this.googleButton.nativeElement.innerHTML = '';
      googleApi.accounts.id.renderButton(this.googleButton.nativeElement, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signup_with',
        shape: 'rectangular',
        width: Math.min(400, this.googleButton.nativeElement.clientWidth || 400),
        locale: 'pt-BR'
      });
      this.cdr.detectChanges();
      return;
    }

    if (attempt < 100) {
      window.setTimeout(() => this.waitForGoogle(clientId, attempt + 1), 50);
    }
  }

  private handleGoogleCredential(credential: string) {
    if (!credential || this.loading || this.googleLoading) return;

    this.googleLoading = true;
    this.api.googleLogin(credential, true).pipe(
      timeout(10000),
      finalize(() => {
        this.googleLoading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: result => {
        if (result.verificationRequired && result.verificationToken) {
          this.startEmailVerification(result.verificationToken, result.email || '');
          return;
        }

        if (!result.authenticated || !result.token || !result.user) {
          this.error = result.message === 'GOOGLE_NOT_CONFIGURED'
            ? 'O login com Google ainda não foi configurado no servidor.'
            : 'Não foi possível validar sua conta Google.';
          return;
        }

        this.authStorage.saveSession(result.token, result.user, true);
        this.router.navigateByUrl('/today');
      },
      error: error => {
        this.error = error?.error?.message === 'GOOGLE_NOT_CONFIGURED'
          ? 'O login com Google ainda não foi configurado no servidor.'
          : 'Não foi possível entrar com o Google.';
      }
    });
  }

  private startEmailVerification(token: string, email: string) {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('remember-verification-token', token);
      window.sessionStorage.setItem('remember-verification-email', email);
      window.sessionStorage.setItem('remember-verification-remember', 'true');
    }
    this.router.navigateByUrl('/confirm-email');
  }

  backToLogin() {
    this.router.navigateByUrl('/login');
  }
}
