/**
 * How the SMTP connection is secured: `ssl` = TLS from the start (usually port 465);
 * `starttls` = upgraded with STARTTLS (usually 587); `none` = unencrypted (only for a server
 * on the same network).
 */
export type SmtpSecurity = 'ssl' | 'starttls' | 'none';

export const SMTP_SECURITY_OPTIONS: readonly { value: SmtpSecurity; label: string; port: number }[] = [
  { value: 'starttls', label: 'STARTTLS (port 587)', port: 587 },
  { value: 'ssl', label: 'SSL/TLS (port 465)', port: 465 },
  { value: 'none', label: 'None (port 25)', port: 25 },
];

/** Usual port for each security mode, to fill in when it changes. */
export const defaultPort = (security: SmtpSecurity): number =>
  SMTP_SECURITY_OPTIONS.find((o) => o.value === security)?.port ?? 587;

/** What the backend returns: never the password, only whether one is saved. */
export interface SmtpSettings {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  hasPassword: boolean;
  fromEmail: string;
  fromName: string;
}

/** What is sent. An empty `password` keeps the saved one. */
export interface SmtpSettingsInput {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

/** An active administrator who can receive the quote request emails. */
export interface MailRecipient {
  id: string;
  name: string;
  email: string;
  roles: string[];
  selected: boolean;
}

export interface MailSettings {
  /** False when the server has no encryption key: nothing can be saved. */
  available: boolean;
  smtp: SmtpSettings | null;
  recipients: MailRecipient[];
}

export const SMTP_LIMITS = { host: 255, username: 255, password: 500, fromEmail: 255, fromName: 100 } as const;

/** Host name or IP: letters, digits, dots and hyphens (same rule as the backend). */
export const HOST_PATTERN = /^[a-zA-Z0-9.-]+$/;

/** True if both lists have the same ids, in any order. */
export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}
