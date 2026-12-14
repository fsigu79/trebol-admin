import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { safeReturnUrl } from '@core/session/session.guards';
import { DomainError } from '@shared/domain/domain-error';
import { MaterialModule } from '@shared/ui/material.module';
import { TablerIconsModule } from 'angular-tabler-icons';
import { LoginUseCase } from '../../../application/use-cases/login.use-case';

/** Inicia sesión contra POST /api/auth/login. */
@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, MaterialModule, TablerIconsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly login = inject(LoginUseCase);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly sending = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.errorMessage.set(null);
    try {
      await this.login.execute(this.form.getRawValue());
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(safeReturnUrl(returnUrl));
    } catch (error) {
      this.errorMessage.set(
        error instanceof DomainError ? error.message : 'No se pudo iniciar sesión. Inténtalo de nuevo.',
      );
    } finally {
      this.sending.set(false);
    }
  }
}
