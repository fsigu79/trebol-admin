import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import {
  GetMailSettingsUseCase,
  SaveMailRecipientsUseCase,
  SaveSmtpSettingsUseCase,
  SendTestMailUseCase,
} from '../../../application/use-cases/mail-settings.use-cases';
import {
  HOST_PATTERN,
  MailSettings,
  SMTP_LIMITS,
  SMTP_SECURITY_OPTIONS,
  SmtpSecurity,
  defaultPort,
  sameIds,
} from '../../../domain/models/mail-settings';

/**
 * Settings › Email: the SMTP server the system sends with (kept encrypted on the server; the
 * password is never shown again) and which administrators receive the new quote requests.
 */
@Component({
  selector: 'app-mail-settings-page',
  imports: [ReactiveFormsModule, MaterialModule, TablerIconsModule, UiCardComponent, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mail-settings.page.html',
})
export class MailSettingsPage implements OnInit {
  private readonly getSettings = inject(GetMailSettingsUseCase);
  private readonly saveSmtpUseCase = inject(SaveSmtpSettingsUseCase);
  private readonly saveRecipientsUseCase = inject(SaveMailRecipientsUseCase);
  private readonly sendTestUseCase = inject(SendTestMailUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly session = inject(CurrentSession);

  /** Without mail.update the page is read-only. */
  protected readonly canEdit = this.session.hasPermission('mail.update');
  protected readonly myEmail = computed(() => this.session.user()?.email ?? '');
  protected readonly limits = SMTP_LIMITS;
  protected readonly securityOptions = SMTP_SECURITY_OPTIONS;

  protected readonly settings = signal<MailSettings | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal<'smtp' | 'recipients' | 'test' | null>(null);
  protected readonly smtpError = signal<string | null>(null);
  protected readonly recipientsError = signal<string | null>(null);
  protected readonly testResult = signal<{ ok: boolean; message: string } | null>(null);
  /** Recipient ids currently ticked. */
  protected readonly picked = signal<string[]>([]);

  protected readonly form = this.fb.group({
    host: ['', [Validators.required, Validators.pattern(HOST_PATTERN), Validators.maxLength(SMTP_LIMITS.host)]],
    security: this.fb.control<SmtpSecurity>('starttls'),
    port: [587, [Validators.required, Validators.min(1), Validators.max(65535)]],
    username: ['', Validators.maxLength(SMTP_LIMITS.username)],
    password: ['', Validators.maxLength(SMTP_LIMITS.password)],
    fromEmail: ['', [Validators.required, Validators.email, Validators.maxLength(SMTP_LIMITS.fromEmail)]],
    fromName: ['Trébol Roses', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(SMTP_LIMITS.fromName)]],
  });

  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });
  protected readonly smtpDirty = computed(() => this.formDirty());
  protected readonly hasPassword = computed(() => this.settings()?.smtp?.hasPassword ?? false);
  protected readonly recipientsDirty = computed(() => {
    const saved = this.settings()?.recipients.filter((r) => r.selected).map((r) => r.id) ?? [];
    return !sameIds(saved, this.picked());
  });
  /** The test uses the saved settings: there must be some, with nothing pending. */
  protected readonly canTest = computed(
    () => this.canEdit && !!this.settings()?.smtp && !this.smtpDirty() && this.busy() === null,
  );

  constructor() {
    if (!this.canEdit) this.form.disable();
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const settings = await this.getSettings.execute();
      this.applySmtp(settings);
      this.applyRecipients(settings);
      if (!settings.available) this.form.disable();
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  /** Changing the security mode moves the port to its usual one. */
  protected securityChanged(): void {
    this.form.controls.port.setValue(defaultPort(this.form.controls.security.value));
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  protected async saveSmtp(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.smtpError.set('Some fields are missing or invalid: they are marked in red.');
      return;
    }
    this.busy.set('smtp');
    this.smtpError.set(null);
    this.testResult.set(null);
    try {
      const smtp = await this.saveSmtpUseCase.execute(this.form.getRawValue(), this.hasPassword());
      this.settings.update((s) => (s ? { ...s, smtp } : s));
      this.resetSmtpForm();
      this.snackBar.open('SMTP server saved', 'OK', { duration: 3000 });
    } catch (error) {
      this.smtpError.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  protected discardSmtp(): void {
    this.resetSmtpForm();
    this.smtpError.set(null);
  }

  protected async sendTest(): Promise<void> {
    this.busy.set('test');
    this.testResult.set(null);
    try {
      const to = await this.sendTestUseCase.execute();
      this.testResult.set({ ok: true, message: `Test email sent to ${to}. Check that inbox (and the spam folder).` });
    } catch (error) {
      this.testResult.set({ ok: false, message: this.messageOf(error) });
    } finally {
      this.busy.set(null);
    }
  }

  protected isPicked(id: string): boolean {
    return this.picked().includes(id);
  }

  protected togglePicked(id: string, checked: boolean): void {
    this.picked.update((ids) => (checked ? [...ids.filter((x) => x !== id), id] : ids.filter((x) => x !== id)));
  }

  protected async saveRecipients(): Promise<void> {
    this.busy.set('recipients');
    this.recipientsError.set(null);
    try {
      const ids = this.picked();
      await this.saveRecipientsUseCase.execute(ids);
      this.settings.update((s) =>
        s ? { ...s, recipients: s.recipients.map((r) => ({ ...r, selected: ids.includes(r.id) })) } : s,
      );
      this.snackBar.open('Recipients saved', 'OK', { duration: 3000 });
    } catch (error) {
      this.recipientsError.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  protected discardRecipients(): void {
    const settings = this.settings();
    if (settings) this.applyRecipients(settings);
    this.recipientsError.set(null);
  }

  private applySmtp(settings: MailSettings): void {
    this.settings.set(settings);
    this.resetSmtpForm();
  }

  private applyRecipients(settings: MailSettings): void {
    this.picked.set(settings.recipients.filter((r) => r.selected).map((r) => r.id));
  }

  private resetSmtpForm(): void {
    const smtp = this.settings()?.smtp;
    this.form.reset(
      smtp
        ? {
            host: smtp.host,
            security: smtp.security,
            port: smtp.port,
            username: smtp.username,
            password: '',
            fromEmail: smtp.fromEmail,
            fromName: smtp.fromName,
          }
        : undefined,
    );
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}
