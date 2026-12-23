import { DomainError } from '@shared/domain/domain-error';
import { HOST_PATTERN, MailSettings, SmtpSettings, SmtpSettingsInput } from '../../domain/models/mail-settings';
import { MailSettingsRepository } from '../../domain/ports/mail-settings.repository';

export class GetMailSettingsUseCase {
  constructor(private readonly repository: MailSettingsRepository) {}

  execute(): Promise<MailSettings> {
    return this.repository.get();
  }
}

export class SaveSmtpSettingsUseCase {
  constructor(private readonly repository: MailSettingsRepository) {}

  /** `hasPassword`: whether one is already saved (then an empty password keeps it). */
  async execute(input: SmtpSettingsInput, hasPassword: boolean): Promise<SmtpSettings> {
    const clean: SmtpSettingsInput = {
      ...input,
      host: input.host.trim(),
      username: input.username.trim(),
      fromEmail: input.fromEmail.trim(),
      fromName: input.fromName.trim(),
    };
    if (!HOST_PATTERN.test(clean.host)) {
      throw new DomainError('Enter the server as a host name or IP, e.g. smtp.example.com.', 'VALIDATION');
    }
    if (clean.username && !clean.password && !hasPassword) {
      throw new DomainError('Enter the password for that user.', 'VALIDATION');
    }
    return this.repository.saveSmtp(clean);
  }
}

export class SaveMailRecipientsUseCase {
  constructor(private readonly repository: MailSettingsRepository) {}

  execute(userIds: string[]): Promise<void> {
    return this.repository.saveRecipients([...new Set(userIds)]);
  }
}

export class SendTestMailUseCase {
  constructor(private readonly repository: MailSettingsRepository) {}

  execute(): Promise<string> {
    return this.repository.sendTest();
  }
}
