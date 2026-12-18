import { DomainError } from '@shared/domain/domain-error';

/** "Contact Us": banner (title, subtitle, image), sales team (each with a photo) and hours. */
export interface SalesPersonContent {
  /** null = added in this edit: the backend assigns the id. */
  id: string | null;
  name: string;
  role: string;
  /** As displayed: "+593 99 869 8662". */
  whatsapp: string;
  email: string;
}

export interface SalesPerson extends SalesPersonContent {
  id: string;
  /** null = no photo uploaded: the site shows a placeholder. */
  photoUrl: string | null;
}

export interface ContactPageContent {
  banner: { title: string; subtitle: string };
  team: { title: string; subtitle: string; people: SalesPersonContent[] };
  hours: { label: string; text: string };
}

export interface ContactPage {
  banner: { title: string; subtitle: string; imageUrl: string | null };
  team: { title: string; subtitle: string; people: SalesPerson[] };
  hours: { label: string; text: string };
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const MAX_SALES_PEOPLE = 6;
export const CONTACT_LIMITS = {
  bannerTitle: 80,
  bannerSubtitle: 300,
  teamTitle: 120,
  teamSubtitle: 300,
  name: 80,
  role: 80,
  whatsapp: 30,
  email: 254,
  hoursLabel: 60,
  hoursText: 200,
} as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s()-]+$/;

/** Digits, spaces, +, -, ( and ), with at least 7 digits (so the WhatsApp link works). */
export function isValidWhatsapp(phone: string): boolean {
  const value = phone.trim();
  return PHONE.test(value) && value.replace(/\D/g, '').length >= 7;
}

export function isValidEmail(email: string): boolean {
  return EMAIL.test(email.trim());
}

export function normalizeContactPageContent(content: ContactPageContent): ContactPageContent {
  const banner = { title: content.banner.title.trim(), subtitle: content.banner.subtitle.trim() };
  const team = { title: content.team.title.trim(), subtitle: content.team.subtitle.trim() };
  const hours = { label: content.hours.label.trim(), text: content.hours.text.trim() };
  if (!banner.title || !team.title) {
    throw new DomainError('Fill in the banner and team titles', 'CONTACT_REQUIRED');
  }
  if (content.team.people.length === 0) {
    throw new DomainError('Add at least one person to the team', 'CONTACT_TEAM_EMPTY');
  }
  if (content.team.people.length > MAX_SALES_PEOPLE) {
    throw new DomainError(`The team allows up to ${MAX_SALES_PEOPLE} people`, 'CONTACT_TEAM_LIMIT');
  }
  const people = content.team.people.map((person, i) => {
    const name = person.name.trim();
    const role = person.role.trim();
    const whatsapp = person.whatsapp.trim();
    const email = person.email.trim().toLowerCase();
    if (!name || !role || !whatsapp || !email) {
      throw new DomainError(`Person ${i + 1} needs a name, role, WhatsApp and email`, 'CONTACT_PERSON_INCOMPLETE');
    }
    if (!isValidWhatsapp(whatsapp)) {
      throw new DomainError(`Person ${i + 1}: the WhatsApp number is not valid`, 'CONTACT_PERSON_WHATSAPP');
    }
    if (!isValidEmail(email)) {
      throw new DomainError(`Person ${i + 1}: the email is not valid`, 'CONTACT_PERSON_EMAIL');
    }
    return { id: person.id, name, role, whatsapp, email };
  });
  return { banner, team: { ...team, people }, hours };
}
