import { DomainError } from '@shared/domain/domain-error';

/**
 * "How to Buy" page (/how-to-buy): banner, the two buying paths, freight and closing.
 * The FAQ link target and the closing buttons are fixed in the site.
 */
export interface HowToBuyText {
  title: string;
  text: string;
}

/** Icons of the steps (same closed set as the backend; Phosphor names). */
export const HOW_TO_BUY_STEP_ICONS = [
  { value: 'list-dashes', label: 'List (form)' },
  { value: 'user-check', label: 'Person with check' },
  { value: 'file', label: 'Document' },
  { value: 'map-trifold', label: 'Map' },
  { value: 'user-list', label: 'Person with list' },
  { value: 'list-checks', label: 'Checklist' },
  { value: 'envelope-simple', label: 'Envelope' },
  { value: 'chat-circle-text', label: 'Chat' },
  { value: 'handshake', label: 'Handshake' },
  { value: 'truck', label: 'Truck' },
  { value: 'airplane-tilt', label: 'Airplane' },
  { value: 'package', label: 'Package' },
] as const;
export type HowToBuyStepIcon = (typeof HOW_TO_BUY_STEP_ICONS)[number]['value'];

export interface HowToBuyStep extends HowToBuyText {
  icon: HowToBuyStepIcon;
}

export interface HowToBuyPageContent {
  banner: { title: string; subtitle: string };
  /** Always 2: "I already import from Ecuador" and "I'm new to importing". */
  paths: { title: string; steps: HowToBuyStep[] }[];
  freight: { title: string; text: string; faqBefore: string; faqLabel: string };
  closing: HowToBuyText;
}

export interface HowToBuyPage extends HowToBuyPageContent {
  /** null = no custom banner: the site uses its default one. */
  bannerImageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const HOW_TO_BUY_LIMITS = {
  paths: 2,
  maxSteps: 6,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  text: 1000,
  short: 200,
  label: 40,
} as const;

/** Trims everything and checks what the backend checks; the form already marks empty fields. */
export function normalizeHowToBuyPageContent(c: HowToBuyPageContent): HowToBuyPageContent {
  const L = HOW_TO_BUY_LIMITS;
  if (c.paths.length !== L.paths) throw new DomainError(`The page needs exactly ${L.paths} paths`, 'HOW_TO_BUY_COUNT');
  for (const path of c.paths) {
    if (path.steps.length < 1 || path.steps.length > L.maxSteps) {
      throw new DomainError(`Each path allows 1 to ${L.maxSteps} steps`, 'HOW_TO_BUY_COUNT');
    }
  }
  const out: HowToBuyPageContent = {
    banner: { title: c.banner.title.trim(), subtitle: c.banner.subtitle.trim() },
    paths: c.paths.map((p) => ({
      title: p.title.trim(),
      steps: p.steps.map((s) => ({ icon: s.icon, title: s.title.trim(), text: s.text.trim() })),
    })),
    freight: {
      title: c.freight.title.trim(),
      text: c.freight.text.trim(),
      faqBefore: c.freight.faqBefore.trim(),
      faqLabel: c.freight.faqLabel.trim(),
    },
    closing: { title: c.closing.title.trim(), text: c.closing.text.trim() },
  };
  const empty = [
    out.banner.title, out.freight.title, out.freight.text, out.freight.faqLabel, out.closing.title,
    ...out.paths.flatMap((p) => [p.title, ...p.steps.flatMap((s) => [s.title, s.text])]),
  ].some((value) => !value);
  if (empty) throw new DomainError('Fill in all the required fields', 'HOW_TO_BUY_REQUIRED');
  return out;
}
