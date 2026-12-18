import { DomainError } from '@shared/domain/domain-error';

/**
 * "Our Quality Standards": banner, grading table, daily control, path from field to Quito, cold chain,
 * traceability, certifications and closing. Certification logos and closing buttons are fixed in the site.
 */
export interface QualityText {
  title: string;
  text: string;
}

/** Icons of the "From Field to Quito" steps (same closed set as the site). */
export const QUALITY_STEP_ICONS = [
  { value: 'scissors', label: 'Scissors (harvest)' },
  { value: 'drop', label: 'Drop (hydration)' },
  { value: 'cube', label: 'Box (packing)' },
  { value: 'thermometer-cold', label: 'Thermometer (cold)' },
] as const;
export type QualityStepIcon = (typeof QUALITY_STEP_ICONS)[number]['value'];

export interface QualityPageContent {
  banner: { title: string; subtitle: string };
  grading: { title: string; intro: string; headers: [string, string]; rows: { parameter: string; standard: string }[]; note: string };
  dailyControl: { items: QualityText[]; imageAlt: string };
  path: { title: string; text: string; steps: (QualityText & { icon: QualityStepIcon })[] };
  coldChain: { title: string; text: string; measures: string[] };
  traceability: { title: string; intro: string; points: string[]; outro: string; imageAlt: string };
  certifications: { title: string; items: { name: string; text: string }[]; affiliation: { before: string; name: string; after: string } };
  closing: QualityText;
}

export const QUALITY_IMAGE_SLOTS = ['banner', 'daily-control', 'traceability'] as const;
export type QualityImageSlot = (typeof QUALITY_IMAGE_SLOTS)[number];

export interface QualityPage extends QualityPageContent {
  /** null = no custom image: the site uses its default one. */
  images: Record<QualityImageSlot, string | null>;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const QUALITY_LIMITS = {
  maxGradingRows: 8,
  maxDailyItems: 3,
  maxSteps: 5,
  maxMeasures: 6,
  maxPoints: 8,
  certifications: 2,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  text: 1000,
  short: 200,
  header: 40,
  cell: 120,
  alt: 200,
} as const;

function inRange(list: unknown[], min: number, max: number, what: string): void {
  if (list.length < min || list.length > max) {
    throw new DomainError(
      min === max ? `The page needs exactly ${min} ${what}` : `The page allows ${min} to ${max} ${what}`,
      'QUALITY_COUNT',
    );
  }
}

const trimText = (t: QualityText): QualityText => ({ title: t.title.trim(), text: t.text.trim() });

/** Trims everything and checks what the backend checks; the form already marks empty fields. */
export function normalizeQualityPageContent(c: QualityPageContent): QualityPageContent {
  const L = QUALITY_LIMITS;
  inRange(c.grading.rows, 1, L.maxGradingRows, 'table rows');
  inRange(c.dailyControl.items, 1, L.maxDailyItems, 'daily control blocks');
  inRange(c.path.steps, 1, L.maxSteps, 'steps');
  inRange(c.coldChain.measures, 1, L.maxMeasures, 'cold chain measures');
  inRange(c.traceability.points, 1, L.maxPoints, 'traceability points');
  inRange(c.certifications.items, L.certifications, L.certifications, 'certifications');
  const out: QualityPageContent = {
    banner: { title: c.banner.title.trim(), subtitle: c.banner.subtitle.trim() },
    grading: {
      title: c.grading.title.trim(),
      intro: c.grading.intro.trim(),
      headers: [c.grading.headers[0].trim(), c.grading.headers[1].trim()],
      rows: c.grading.rows.map((r) => ({ parameter: r.parameter.trim(), standard: r.standard.trim() })),
      note: c.grading.note.trim(),
    },
    dailyControl: { items: c.dailyControl.items.map(trimText), imageAlt: c.dailyControl.imageAlt.trim() },
    path: { title: c.path.title.trim(), text: c.path.text.trim(), steps: c.path.steps.map((s) => ({ icon: s.icon, ...trimText(s) })) },
    coldChain: { title: c.coldChain.title.trim(), text: c.coldChain.text.trim(), measures: c.coldChain.measures.map((m) => m.trim()) },
    traceability: {
      title: c.traceability.title.trim(),
      intro: c.traceability.intro.trim(),
      points: c.traceability.points.map((p) => p.trim()),
      outro: c.traceability.outro.trim(),
      imageAlt: c.traceability.imageAlt.trim(),
    },
    certifications: {
      title: c.certifications.title.trim(),
      items: c.certifications.items.map((i) => ({ name: i.name.trim(), text: i.text.trim() })),
      affiliation: {
        before: c.certifications.affiliation.before.trim(),
        name: c.certifications.affiliation.name.trim(),
        after: c.certifications.affiliation.after.trim(),
      },
    },
    closing: trimText(c.closing),
  };
  const empty = [
    out.banner.title, out.grading.title, ...out.grading.headers, out.path.title, out.coldChain.title,
    out.traceability.title, out.certifications.title, out.closing.title,
    ...out.grading.rows.flatMap((r) => [r.parameter, r.standard]),
    ...out.dailyControl.items.flatMap((i) => [i.title, i.text]),
    ...out.path.steps.flatMap((s) => [s.title, s.text]),
    ...out.coldChain.measures,
    ...out.traceability.points,
    ...out.certifications.items.flatMap((i) => [i.name, i.text]),
  ].some((value) => !value);
  if (empty) throw new DomainError('Fill in all the required fields', 'QUALITY_REQUIRED');
  return out;
}
