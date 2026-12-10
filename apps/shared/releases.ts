/**
 * The shape of the release history the demo site's Releases view renders, and the vocabulary of
 * entry tags and groups it sorts by.
 *
 * Produced at build time by the `changelogs` vite plugin (`scripts/release/changelogs.ts`) from the
 * packages' CHANGELOG files, and consumed through the `virtual:changelogs` module. The types live
 * here rather than in the plugin because the site's tsconfig covers `apps/` but not `scripts/`, so
 * a type imported from the plugin resolves to `any`.
 */

/** The version label given to pending, unpublished changesets. */
export const UNRELEASED = 'Unreleased';

/** Each tag answers one yes-or-no question about a change; an entry carries every one that holds. */
export const TAGS = {
  breaking: 'consumer code or saved data has to change',
  deprecates: 'marks something deprecated; it still works',
  api: 'adds public surface: an export, a prop, an option, an action id',
  new: 'a capability a user can see, with or without new API',
  behavior: 'existing code acts differently with no code change, on purpose and not as a fix',
  data: 'changes serialized output or how saved documents load',
  visual: 'rendered pixels differ',
  perf: 'measurably faster or leaner',
  fix: 'corrects a defect',
  internal: 'nothing a consumer can observe',
} as const;

export type Tag = keyof typeof TAGS;

/** A release's groups, in the order they are listed. A quiet one is listed only when asked for. */
export const GROUPS = [
  { id: 'breaking', label: 'Breaking', quiet: false },
  { id: 'new', label: 'New', quiet: false },
  { id: 'changed', label: 'Changed', quiet: false },
  { id: 'perf', label: 'Performance', quiet: false },
  { id: 'fix', label: 'Fixes', quiet: true },
  { id: 'internal', label: 'Internal', quiet: true },
] as const satisfies readonly { id: string; label: string; quiet: boolean }[];

export type GroupId = (typeof GROUPS)[number]['id'];

/** The group each tag puts an entry in; the first that an entry carries decides. A fix stays a fix
 *  whatever else it did, unless readers must act on it or can see a new capability. */
const GROUP_BY_TAG: readonly (readonly [Tag, GroupId])[] = [
  ['breaking', 'breaking'],
  ['deprecates', 'changed'],
  ['new', 'new'],
  ['fix', 'fix'],
  ['api', 'new'],
  ['behavior', 'changed'],
  ['data', 'changed'],
  ['perf', 'perf'],
  ['visual', 'changed'],
  ['internal', 'internal'],
];

/** An entry with no tags (published before markers, and missing from the backfill) reads as changed. */
export function groupOf(tags: readonly Tag[]): GroupId {
  return GROUP_BY_TAG.find(([tag]) => tags.includes(tag))?.[1] ?? 'changed';
}

const QUIET: ReadonlySet<GroupId> = new Set(GROUPS.filter((g) => g.quiet).map((g) => g.id));

/** Whether an entry goes unlisted until asked for: a fix or an internal change. */
export function isQuiet(tags: readonly Tag[]): boolean {
  return QUIET.has(groupOf(tags));
}

/** One changeset, as it appeared in one or more packages' changelogs. */
export interface ChangelogEntry {
  /** Changeset hash, or a synthesized key when the entry has none. */
  id: string;
  /** Unscoped package names this entry appeared in, alphabetical. */
  packages: string[];
  /** The entry's opening sentence as HTML, inline-rendered. */
  titleHtml: string;
  /** Everything after the opening sentence as HTML. Often empty. */
  bodyHtml: string;
  tags: Tag[];
  /** The author's sort suggestion, higher first; 0 when unset. */
  rank: number;
  /** Chosen at release time as one of the release's highlights. */
  pick: boolean;
}

/** One published version, with every entry. All packages share a version, so a release is the
 *  union of what every package recorded under that number. */
export interface Release {
  version: string;
  /** Author date of the commit that introduced this version's heading. */
  date?: string;
  entries: ChangelogEntry[];
}

/** An entry shown at the top of its release, before the release's entries are loaded. */
export type Highlight = Pick<ChangelogEntry, 'id' | 'titleHtml' | 'packages' | 'tags'>;

/** What the Releases view knows about a release before it is opened. */
export interface ReleaseSummary {
  version: string;
  date?: string;
  /** Each entry's group, packages, and tags, in entry order: enough to count and filter a release
   *  without loading it. */
  shape: { group: GroupId; packages: string[]; tags: Tag[] }[];
  /** The picks, or when there are none the top-ranked entries outside the quiet groups. */
  highlights: Highlight[];
  /** Whether `highlights` were picked rather than fallen back to. */
  curated: boolean;
}

/** One entry of `virtual:changelogs` or `virtual:changelogs/older`: a summary, and its entries fetched on demand. */
export interface ReleaseIndexEntry extends ReleaseSummary {
  load: () => Promise<ChangelogEntry[]>;
}

/** How many entries a release without picks shows at its top, and how many outside the quiet groups it
 *  needs before it shows any: a short release is its own summary. */
export const FALLBACK_HIGHLIGHTS = 3;
export const FALLBACK_MIN_ENTRIES = 8;

const GROUP_ORDER = new Map<GroupId, number>(GROUPS.map((g, i) => [g.id, i]));

/** Group first, then rank, then breadth. */
export function compareEntries(a: ChangelogEntry, b: ChangelogEntry): number {
  return (
    GROUP_ORDER.get(groupOf(a.tags))! - GROUP_ORDER.get(groupOf(b.tags))! ||
    b.rank - a.rank ||
    b.packages.length - a.packages.length
  );
}

export function summarize(release: Release): ReleaseSummary {
  const picks = release.entries.filter((e) => e.pick);
  const shown = release.entries.filter((e) => !isQuiet(e.tags));
  const chosen = picks.length
    ? picks
    : shown.length < FALLBACK_MIN_ENTRIES
      ? []
      : shown.sort((a, b) => b.rank - a.rank || compareEntries(a, b)).slice(0, FALLBACK_HIGHLIGHTS);
  return {
    version: release.version,
    ...(release.date ? { date: release.date } : {}),
    shape: release.entries.map((e) => ({ group: groupOf(e.tags), packages: e.packages, tags: e.tags })),
    highlights: chosen.map(({ id, titleHtml, packages: p, tags }) => ({ id, titleHtml, packages: p, tags })),
    curated: picks.length > 0,
  };
}

/** What the Releases view is narrowed to. Within one list the choices are a union; across the two,
 *  an entry has to pass both. One changeset rarely touches two packages for the same reason, so
 *  intersecting packages would almost always empty the list. */
export interface Filter {
  packages: readonly string[];
  tags: readonly Tag[];
  /** Whether the quiet groups are listed too. Choosing tags lists them regardless. */
  verbose: boolean;
}

export const NO_FILTER: Filter = { packages: [], tags: [], verbose: false };

/** Whether an entry survives `filter`: it names any chosen package and carries any chosen tag, with
 *  an empty list passing everything but the quiet entries a filter without tags or `verbose` leaves out. */
export function matches(
  entry: { readonly packages: readonly string[]; readonly tags: readonly Tag[] },
  filter: Filter,
): boolean {
  return (
    (filter.packages.length === 0 || entry.packages.some((p) => filter.packages.includes(p))) &&
    (filter.tags.length === 0
      ? filter.verbose || !isQuiet(entry.tags)
      : entry.tags.some((t) => filter.tags.includes(t)))
  );
}

/** Entries per group among those `filter` keeps, in group order, leaving out empty groups. */
export function countGroups(
  shape: ReleaseSummary['shape'],
  filter: Filter,
): { id: GroupId; label: string; count: number }[] {
  return GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    count: shape.filter((s) => s.group === g.id && matches(s, filter)).length,
  })).filter((g) => g.count > 0);
}

/** An index whose entries are already in hand: what tests and anything without the plugin use. */
export function indexReleases(releases: readonly Release[]): ReleaseIndexEntry[] {
  return releases.map((release) => ({
    ...summarize(release),
    load: () => Promise.resolve(release.entries),
  }));
}
