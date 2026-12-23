import { importProvidersFrom, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession, SessionUser } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import {
  GetMailSettingsUseCase,
  SaveMailRecipientsUseCase,
  SaveSmtpSettingsUseCase,
  SendTestMailUseCase,
} from '../../../application/use-cases/mail-settings.use-cases';
import { MailSettings } from '../../../domain/models/mail-settings';
import { MailSettingsPage } from './mail-settings.page';

const SAVED: MailSettings = {
  available: true,
  smtp: {
    host: 'smtp.example.com',
    port: 587,
    security: 'starttls',
    username: 'mailer@example.com',
    hasPassword: true,
    fromEmail: 'quotes@example.com',
    fromName: 'Trébol Roses',
  },
  recipients: [
    { id: 'u1', name: 'Ana Admin', email: 'ana@x.com', roles: ['Super administrator'], selected: true },
    { id: 'u2', name: 'Luis Admin', email: 'luis@x.com', roles: ['Super administrator'], selected: false },
  ],
};

describe('MailSettingsPage', () => {
  async function setup(settings: MailSettings, permissions: string[] = ['mail.read', 'mail.update']) {
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const saveSmtp = vi.fn(async (input: { password: string }) => ({ ...settings.smtp!, ...input, hasPassword: true }));
    const saveRecipients = vi.fn(async () => undefined);
    const sendTest = vi.fn(async () => 'me@x.com');
    const user = signal<SessionUser>({
      id: 'me', email: 'me@x.com', firstName: 'Me', lastName: 'X', avatarUrl: null, roles: [], permissions,
    });
    TestBed.configureTestingModule({
      imports: [MailSettingsPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetMailSettingsUseCase, useValue: { execute: async () => structuredClone(settings) } },
        { provide: SaveSmtpSettingsUseCase, useValue: { execute: saveSmtp } },
        { provide: SaveMailRecipientsUseCase, useValue: { execute: saveRecipients } },
        { provide: SendTestMailUseCase, useValue: { execute: sendTest } },
        { provide: CurrentSession, useValue: { user, hasPermission: (p: string) => user().permissions.includes(p) } },
      ],
    });
    const fixture = TestBed.createComponent(MailSettingsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const $ = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
    const type = (selector: string, value: string) => {
      const input = $<HTMLInputElement>(selector);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    return { fixture, el, $, type, saveSmtp, saveRecipients, sendTest };
  }

  it('shows the saved server without the password, and the recipients', async () => {
    const { $, el } = await setup(SAVED);
    expect($<HTMLInputElement>('#mail-settings-host').value).toBe('smtp.example.com');
    expect($<HTMLInputElement>('#mail-settings-password').value).toBe('');
    expect($<HTMLInputElement>('#mail-settings-password').placeholder).toContain('saved');
    expect(el.querySelectorAll('#mail-settings-recipients li')).toHaveLength(2);
    expect($<HTMLButtonElement>('#mail-settings-save-smtp').disabled).toBe(true);
    expect($<HTMLButtonElement>('#mail-settings-test').disabled).toBe(false);
  });

  it('saves the server; while there are unsaved changes the test is disabled', async () => {
    const { $, type, saveSmtp, fixture } = await setup(SAVED);
    type('#mail-settings-host', 'mail.example.com');
    expect($<HTMLButtonElement>('#mail-settings-test').disabled).toBe(true);

    $<HTMLButtonElement>('#mail-settings-save-smtp').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(saveSmtp).toHaveBeenCalledWith(expect.objectContaining({ host: 'mail.example.com', password: '' }), true);
    expect($<HTMLButtonElement>('#mail-settings-test').disabled).toBe(false);
  });

  it('sends a test email and shows the result, or the server reason', async () => {
    const { $, sendTest, fixture } = await setup(SAVED);
    $<HTMLButtonElement>('#mail-settings-test').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect($('#mail-settings-test-result').textContent).toContain('Test email sent to me@x.com');

    sendTest.mockRejectedValueOnce(new DomainError('The test email could not be sent: 535 Authentication failed', 'X'));
    $<HTMLButtonElement>('#mail-settings-test').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect($('#mail-settings-test-result').textContent).toContain('535 Authentication failed');
  });

  it('saves the ticked recipients', async () => {
    const { $, el, saveRecipients, fixture } = await setup(SAVED);
    const boxes = el.querySelectorAll<HTMLInputElement>('#mail-settings-recipients input[type="checkbox"]');
    boxes[1].click();
    fixture.detectChanges();
    $<HTMLButtonElement>('#mail-settings-save-recipients').click();
    await fixture.whenStable();
    expect(saveRecipients).toHaveBeenCalledWith(['u1', 'u2']);
  });

  it('without a saved server the test is disabled; without the key the form is locked', async () => {
    const empty = await setup({ ...SAVED, smtp: null });
    expect(empty.$<HTMLButtonElement>('#mail-settings-test').disabled).toBe(true);
    TestBed.resetTestingModule();

    const locked = await setup({ available: false, smtp: null, recipients: [] });
    expect(locked.$('#mail-settings-unavailable')).toBeTruthy();
    expect(locked.$<HTMLInputElement>('#mail-settings-host').disabled).toBe(true);
    expect(locked.el.querySelector('#mail-settings-save-smtp')).toBeNull();
  });

  it('read-only without mail.update', async () => {
    const { $, el } = await setup(SAVED, ['mail.read']);
    expect($('#mail-settings-read-only')).toBeTruthy();
    expect($<HTMLInputElement>('#mail-settings-host').disabled).toBe(true);
    expect(el.querySelector('#mail-settings-save-smtp')).toBeNull();
    expect(el.querySelector('#mail-settings-save-recipients')).toBeNull();
  });
});
