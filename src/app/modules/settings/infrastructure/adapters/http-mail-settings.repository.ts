import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { MailSettings, SmtpSettings, SmtpSettingsInput } from '../../domain/models/mail-settings';
import { MailSettingsRepository } from '../../domain/ports/mail-settings.repository';

async function call<T>(request: Observable<T>, fallback: string): Promise<T> {
  try {
    return await firstValueFrom(request, { defaultValue: undefined as T });
  } catch (error) {
    throw toDomainError(error, fallback);
  }
}

const toSmtp = (s: SmtpSettings): SmtpSettings => ({
  host: s.host,
  port: s.port,
  security: s.security,
  username: s.username,
  hasPassword: s.hasPassword,
  fromEmail: s.fromEmail,
  fromName: s.fromName,
});

/** HTTP adapter: {apiUrl}/mail-settings. */
@Injectable()
export class HttpMailSettingsRepository extends MailSettingsRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/mail-settings`;

  override async get(): Promise<MailSettings> {
    const body = await call(this.http.get<MailSettings>(this.base), "Couldn't load the email settings.");
    return {
      available: body.available,
      smtp: body.smtp ? toSmtp(body.smtp) : null,
      recipients: body.recipients.map(({ id, name, email, roles, selected }) => ({ id, name, email, roles, selected })),
    };
  }

  override async saveSmtp(input: SmtpSettingsInput): Promise<SmtpSettings> {
    // An empty password means "keep the saved one": it isn't sent.
    const { password, ...rest } = input;
    const body = password ? input : rest;
    return toSmtp(await call(this.http.put<SmtpSettings>(`${this.base}/smtp`, body), "Couldn't save the SMTP server."));
  }

  override async saveRecipients(userIds: string[]): Promise<void> {
    await call(this.http.put<void>(`${this.base}/recipients`, { userIds }), "Couldn't save the recipients.");
  }

  override async sendTest(): Promise<string> {
    const body = await call(
      this.http.post<{ sentTo: string }>(`${this.base}/test`, {}),
      "Couldn't send the test email.",
    );
    return body.sentTo;
  }
}
