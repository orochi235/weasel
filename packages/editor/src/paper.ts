import { getOwn } from '@weasel-js/registry';
import type { PageSize } from './paperLayer';

/** Which way up a page is: `'portrait'` runs its long side down, `'landscape'` across. */
export type Orientation = 'portrait' | 'landscape';

/** A paper size: a stable key, which a saved document carries, the name a menu shows, and its portrait size in world
 *  units at 96 per inch. */
export interface Paper<K extends string = string> {
  readonly key: K;
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

/** Every paper size the editor knows, portrait, at 96 per inch. An app offers all of them or a subset
 *  ({@link papersFor}). The keys are what saved documents and exported SVGs carry, so they never change. */
export const PAPERS = [
  { key: 'letter', label: 'US Letter', width: 816, height: 1056 },
  { key: 'legal', label: 'Legal', width: 816, height: 1344 },
  { key: 'tabloid', label: 'Tabloid', width: 1056, height: 1632 },
  { key: 'a4', label: 'A4', width: 794, height: 1123 },
  { key: 'a3', label: 'A3', width: 1123, height: 1587 },
] as const satisfies readonly Paper[];

/** The key of a paper in {@link PAPERS}. */
export type PaperKey = (typeof PAPERS)[number]['key'];

/** The paper a new document gets. */
export const DEFAULT_PAPER = 'letter' satisfies PaperKey;

/** What a paper select shows for a page of none of the listed sizes. */
export const CUSTOM_PAPER = { value: 'custom', label: 'Custom' } as const;

/** A page size as Page Setup reads it: which paper, or custom, which way up, and the size itself. */
export interface PaperSetup<K extends string = PaperKey> extends PageSize {
  paper: K | typeof CUSTOM_PAPER.value;
  orientation: Orientation;
}

const BY_KEY: Readonly<Record<PaperKey, Paper<PaperKey>>> = Object.fromEntries(PAPERS.map((p) => [p.key, p])) as never;

/** The papers of `keys`, in that order: the list an app offers. */
export function papersFor<const K extends PaperKey>(keys: readonly K[]): readonly Paper<K>[] {
  return keys.map((k) => BY_KEY[k] as Paper<K>);
}

/** Whether `value` is the key of one of `papers`, {@link PAPERS} by default. */
export function isPaperKey(value: unknown): value is PaperKey;
export function isPaperKey<K extends string>(value: unknown, papers: readonly Paper<K>[]): value is K;
export function isPaperKey(value: unknown, papers: readonly Paper[] = PAPERS): boolean {
  return typeof value === 'string' && papers.some((p) => p.key === value);
}

/** Which way up `size` is: landscape when it is wider than tall, else portrait. */
export function orientationOf(size: PageSize): Orientation {
  return size.width > size.height ? 'landscape' : 'portrait';
}

/** `size` turned so its long side runs the way `orientation` says. */
export function withOrientation(size: PageSize, orientation: Orientation): PageSize {
  const long = Math.max(size.width, size.height);
  const short = Math.min(size.width, size.height);
  return orientation === 'landscape' ? { width: long, height: short } : { width: short, height: long };
}

/** The size of paper `key` turned `orientation`, portrait by default. */
export function paperSize(key: PaperKey, orientation: Orientation = 'portrait'): PageSize {
  return withOrientation(getOwn(BY_KEY, key)!, orientation);
}

/** How Page Setup reads an existing page's size: one of `papers` either way up, {@link PAPERS} by default, else
 *  custom. */
export function paperSetupOf(size: PageSize): PaperSetup;
export function paperSetupOf<K extends string>(size: PageSize, papers: readonly Paper<K>[]): PaperSetup<K>;
export function paperSetupOf(size: PageSize, papers: readonly Paper[] = PAPERS): PaperSetup<string> {
  const orientation = orientationOf(size);
  for (const p of papers) {
    const s = withOrientation(p, orientation);
    if (s.width === size.width && s.height === size.height) return { paper: p.key, orientation, ...s };
  }
  return { paper: CUSTOM_PAPER.value, orientation, width: size.width, height: size.height };
}

/** The one of `papers`, {@link PAPERS} by default, whose portrait size `size` is, else `null`: the reading a document that records a paper's key
 *  and not its orientation needs, since a turned page would come back upright. */
export function paperKeyOf(size: PageSize): PaperKey | null;
export function paperKeyOf<K extends string>(size: PageSize, papers: readonly Paper<K>[]): K | null;
export function paperKeyOf(size: PageSize, papers: readonly Paper[] = PAPERS): string | null {
  return papers.find((p) => p.width === size.width && p.height === size.height)?.key ?? null;
}

/** `papers`, {@link PAPERS} by default, as `{ value, label }`, the shape a select or a menu takes. */
export function paperOptions(): readonly { value: PaperKey; label: string }[];
export function paperOptions<K extends string>(papers: readonly Paper<K>[]): readonly { value: K; label: string }[];
export function paperOptions(papers: readonly Paper[] = PAPERS): readonly { value: string; label: string }[] {
  return papers.map(({ key, label }) => ({ value: key, label }));
}
