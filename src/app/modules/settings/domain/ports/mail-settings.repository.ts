import { MailSettings, SmtpSettings, SmtpSettingsInput } from '../models/mail-settings';

/** Port to the email settings backend (/mail-settings). */
export abstract class MailSettingsRepository {
  abstract get(): Promise<MailSettings>;
  abstract saveSmtp(input: SmtpSettingsInput): Promise<SmtpSettings>;
  abstract saveRecipients(userIds: string[]): Promise<void>;
  /** Sends a test email to the signed-in user; resolves with the address it went to. */
  abstract sendTest(): Promise<string>;
}
