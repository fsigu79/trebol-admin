import { DomainError } from '@shared/domain/domain-error';

/**
 * "Our Farm": banner, stats, story ("Where our flowers grow"), 3 pillars, "What makes us different",
 * videos and closing. The closing buttons and the pillar link to the Quality page are fixed in the site.
 */
export interface FarmText {
  title: string;
  text: string;
}

export interface FarmVideoContent {
  /** null = added in this edit: the backend assigns the id. */
  id: string | null;
  title: string;
  url: string;
}

export interface FarmVideo extends FarmVideoContent {
  id: string;
}

const YOUTUBE_ID = /^[\w-]{11}$/;

/** The id of a YouTube video link (watch, youtu.be, shorts, embed, live), or null if it isn't one. */
export function youtubeVideoId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^(www|m)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = parsed.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = parsed.pathname === '/watch' ? parsed.searchParams.get('v') : (/^\/(?:embed|shorts|live)\/([^/]+)/.exec(parsed.pathname)?.[1] ?? null);
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** The preview image YouTube publishes for a video. */
export const youtubePoster = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export interface FarmPageContent {
  banner: { title: string; subtitle: string };
  stats: { value: string; label: string }[];
  story: { title: string; text: string; growing: { title: string; intro: string; points: { label: string; text: string }[] } };
  pillars: FarmText[];
  difference: { title: string; intro: string; items: FarmText[] };
  videos: { title: string; text: string; channel: { label: string; url: string }; items: FarmVideoContent[] };
  closing: FarmText;
}

export const FARM_IMAGE_SLOTS = ['banner', 'story-main', 'story-detail', 'difference'] as const;
export type FarmImageSlot = (typeof FARM_IMAGE_SLOTS)[number];

export interface FarmPage extends Omit<FarmPageContent, 'videos'> {
  videos: Omit<FarmPageContent['videos'], 'items'> & { items: FarmVideo[] };
  /** null = no custom image: the site uses its default one. */
  images: Record<FarmImageSlot, string | null>;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const FARM_LIMITS = {
  maxStats: 4,
  maxGrowingPoints: 8,
  pillars: 3,
  maxDifferenceItems: 5,
  maxVideos: 3,
  bannerTitle: 80,
  bannerSubtitle: 300,
  statValue: 20,
  statLabel: 60,
  title: 120,
  text: 1500,
  shortText: 600,
  pointLabel: 60,
  pointText: 300,
  linkLabel: 40,
  url: 500,
} as const;

/** Only http(s) links: the site opens them in a new tab. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

const trimText = (t: FarmText): FarmText => ({ title: t.title.trim(), text: t.text.trim() });

function inRange(list: unknown[], min: number, max: number, what: string): void {
  if (list.length < min || list.length > max) {
    throw new DomainError(
      min === max ? `The page needs exactly ${min} ${what}` : `The page allows ${min} to ${max} ${what}`,
      'FARM_COUNT',
    );
  }
}

/** Trims everything and checks what the backend checks; the form already marks empty fields. */
export function normalizeFarmPageContent(c: FarmPageContent): FarmPageContent {
  inRange(c.stats, 1, FARM_LIMITS.maxStats, 'stats');
  inRange(c.story.growing.points, 1, FARM_LIMITS.maxGrowingPoints, 'growing points');
  inRange(c.pillars, FARM_LIMITS.pillars, FARM_LIMITS.pillars, 'pillars');
  inRange(c.difference.items, 1, FARM_LIMITS.maxDifferenceItems, 'items');
  inRange(c.videos.items, 1, FARM_LIMITS.maxVideos, 'videos');
  const out: FarmPageContent = {
    banner: { title: c.banner.title.trim(), subtitle: c.banner.subtitle.trim() },
    stats: c.stats.map((s) => ({ value: s.value.trim(), label: s.label.trim() })),
    story: {
      title: c.story.title.trim(),
      text: c.story.text.trim(),
      growing: {
        title: c.story.growing.title.trim(),
        intro: c.story.growing.intro.trim(),
        points: c.story.growing.points.map((p) => ({ label: p.label.trim(), text: p.text.trim() })),
      },
    },
    pillars: c.pillars.map(trimText),
    difference: { title: c.difference.title.trim(), intro: c.difference.intro.trim(), items: c.difference.items.map(trimText) },
    videos: {
      title: c.videos.title.trim(),
      text: c.videos.text.trim(),
      channel: { label: c.videos.channel.label.trim(), url: c.videos.channel.url.trim() },
      items: c.videos.items.map((v) => ({ id: v.id, title: v.title.trim(), url: v.url.trim() })),
    },
    closing: trimText(c.closing),
  };
  const empty = [
    out.banner.title, out.story.title, out.story.text, out.story.growing.title, out.difference.title,
    out.videos.title, out.videos.channel.label, out.videos.channel.url, out.closing.title,
    ...out.stats.flatMap((s) => [s.value, s.label]),
    ...out.story.growing.points.flatMap((p) => [p.label, p.text]),
    ...out.pillars.flatMap((p) => [p.title, p.text]),
    ...out.difference.items.flatMap((i) => [i.title, i.text]),
    ...out.videos.items.flatMap((v) => [v.title, v.url]),
  ].some((value) => !value);
  if (empty) throw new DomainError('Fill in all the required fields', 'FARM_REQUIRED');
  if (!isHttpUrl(out.videos.channel.url) || out.videos.items.some((v) => !isHttpUrl(v.url))) {
    throw new DomainError('Links must start with http:// or https://', 'FARM_UNSAFE_URL');
  }
  return out;
}
