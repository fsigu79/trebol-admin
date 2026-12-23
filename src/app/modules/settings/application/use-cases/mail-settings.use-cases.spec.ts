import { DomainError } from '@shared/domain/domain-error';
import { SmtpSettingsInput } from '../../domain/models/mail-settings';
import { MailSettingsRepository } from '../../domain/ports/mail-settings.repository';
import { SaveMailRecipientsUseCase, SaveSmtpSettingsUseCase } from './mail-settings.use-cases';

function repo() {
  return {
    saveSmtp: vi.fn(async (input: SmtpSettingsInput) => ({ ...input, hasPassword: !!input.password })),
    saveRecipients: vi.fn(async () => undefined),
  } as unknown as MailSettingsRepository & Record<'saveSmtp' | 'saveRecipients', ReturnType<typeof vi.fn>>;
}

const input = (overrides: Partial<SmtpSettingsInput> = {}): SmtpSettingsInput => ({
  host: ' smtp.example.com ',
  port: 587,
  security: 'starttls',
  username: ' mailer@example.com ',
  password: 's3cret',
  fromEmail: ' quotes@example.com ',
  fromName: ' Trébol Roses ',
  ...overrides,
});

describe('SaveSmtpSettingsUseCase', () => {
  it('trims the texts before sending', async () => {
    const r = repo();
    await new SaveSmtpSettingsUseCase(r).execute(input(), false);
    expect(r.saveSmtp).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 587,
      security: 'starttls',
      username: 'mailer@example.com',
      password: 's3cret',
      fromEmail: 'quotes@example.com',
      fromName: 'Trébol Roses',
    });
  });

  it('a user needs a password, unless one is already saved', async () => {
    const r = repo();
    await expect(new SaveSmtpSettingsUseCase(r).execute(input({ password: '' }), false)).rejects.toThrow(DomainError);
    await new SaveSmtpSettingsUseCase(r).execute(input({ password: '' }), true);
    await new SaveSmtpSettingsUseCase(r).execute(input({ username: '', password: '' }), false);
    expect(r.saveSmtp).toHaveBeenCalledTimes(2);
  });

  it('rejects a server that is not a host name or IP', async () => {
    await expect(new SaveSmtpSettingsUseCase(repo()).execute(input({ host: 'smtp://x.com' }), true)).rejects.toThrow(
      /host name or IP/,
    );
  });
});

describe('SaveMailRecipientsUseCase', () => {
  it('sends each user once', async () => {
    const r = repo();
    await new SaveMailRecipientsUseCase(r).execute(['a', 'b', 'a']);
    expect(r.saveRecipients).toHaveBeenCalledWith(['a', 'b']);
  });
});
