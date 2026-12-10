import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useWindowEvent } from '@weasel-js/react';
import num from '@weasel-js/theme/numeric.module.css';
import { type Filter, isQuiet, matches, NO_FILTER, type ReleaseIndexEntry, type Tag, TAGS } from '@shared/releases';
import { hasOwnKey } from '@weasel-js/registry';
import { isReleasesPage, VERSION_PARAM } from './routes';
import { isPlainClick } from './isPlainClick';
import { describeFilter, ReleaseFilter } from './ReleaseFilter';
import { ReleaseSection } from './ReleaseSection';
import './Releases.css';

/** The filter lives in the query string, not the hash: the hash is the app's
 *  router and it rewrites itself to the bare view id on every change. */
const PACKAGE_PARAM = 'pkg';
const TAG_PARAM = 'tag';
const VERBOSE_PARAM = 'verbose';

type Counts = readonly [packages: readonly (readonly [string, number])[], tags: readonly (readonly [Tag, number])[]];

/** Every package that appears anywhere in `releases`, sorted. */
function packagesIn(releases: readonly ReleaseIndexEntry[]): string[] {
  return [...new Set(releases.flatMap((r) => r.shape.flatMap((e) => e.packages)))].sort((a, b) => a.localeCompare(b));
}

/** Every tag that appears anywhere in `releases`. */
function tagsIn(releases: readonly ReleaseIndexEntry[]): ReadonlySet<Tag> {
  return new Set(releases.flatMap((r) => r.shape.flatMap((e) => e.tags)));
}

/** Every package and tag that appears anywhere in `releases`, with how many entries filtering to it
 *  would leave: a package counts its entries that pass the tag filter, a tag those that pass the
 *  package filter. Tags keep their `TAGS` order. */
function countsIn(releases: readonly ReleaseIndexEntry[], packages: readonly string[], filter: Filter): Counts {
  const byPackage = new Map<string, number>(packages.map((p) => [p, 0]));
  const byTag = new Map<Tag, number>();
  const tagsOnly: Filter = { ...filter, packages: [] };
  const packagesOnly: Filter = { packages: filter.packages, tags: [], verbose: true };
  for (const release of releases) {
    for (const entry of release.shape) {
      const forPackages = matches(entry, tagsOnly);
      const forTags = matches(entry, packagesOnly);
      for (const name of entry.packages) if (forPackages) byPackage.set(name, byPackage.get(name)! + 1);
      for (const tag of entry.tags) byTag.set(tag, (byTag.get(tag) ?? 0) + (forTags ? 1 : 0));
    }
  }
  return [
    [...byPackage],
    (Object.keys(TAGS) as Tag[]).filter((t) => byTag.has(t)).map((t) => [t, byTag.get(t)!] as const),
  ];
}

function readList(params: URLSearchParams, name: string): string[] {
  const raw = params.get(name);
  return raw ? raw.split(',').filter(Boolean) : [];
}

/** The filter the URL names. A package or tag this page does not list is kept, since the other page may. */
function readFilter(): Filter {
  const params = new URLSearchParams(window.location.search);
  return {
    packages: readList(params, PACKAGE_PARAM),
    tags: readList(params, TAG_PARAM).filter((t): t is Tag => hasOwnKey(TAGS, t)),
    verbose: params.has(VERBOSE_PARAM),
  };
}

/** The version `?v=` names, when it is one this page lists: the other page's is not kept here. */
function readVersion(releases: readonly ReleaseIndexEntry[]): string | null {
  const version = new URLSearchParams(window.location.search).get(VERSION_PARAM);
  return releases.some((r) => r.version === version) ? version : null;
}

function currentPage(): string {
  return window.location.hash.replace(/^#/, '');
}

/** Write this view's query params, each dropped when it has no value. */
function writeParams(filter: Filter, version: string | null): void {
  const url = new URL(window.location.href);
  const params = [
    [PACKAGE_PARAM, filter.packages],
    [TAG_PARAM, filter.tags],
    [VERBOSE_PARAM, filter.verbose ? ['1'] : []],
    [VERSION_PARAM, version ? [version] : []],
  ] as const;
  for (const [name, list] of params) {
    if (list.length === 0) url.searchParams.delete(name);
    else url.searchParams.set(name, list.join(','));
  }
  window.history.replaceState(null, '', url);
}

function toggled<T extends string>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item].sort();
}

/** The address of release history page `id`, keeping the filter but not the version. */
function releasesPageUrl(id: string): URL {
  const url = new URL(window.location.href);
  url.searchParams.delete(VERSION_PARAM);
  url.hash = id;
  return url;
}

function openReleasesPage(id: string): void {
  window.history.pushState(null, '', releasesPageUrl(id));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** A link to the other release history page. Its address is the current one's, read again as a pointer or
 *  focus reaches it, so a link opened in a new tab carries the filter as it is then and no version. */
export function ReleasesPageLink({ id, children }: { id: string; children: ReactNode }) {
  const refresh = (e: { currentTarget: HTMLAnchorElement }) => { e.currentTarget.href = releasesPageUrl(id).href; };
  return (
    <p className="ckd-releases-other">
      <a
        href={`#${id}`}
        onPointerDown={refresh}
        onFocus={refresh}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          openReleasesPage(id);
        }}
      >
        {children}
      </a>
    </p>
  );
}

/**
 * The filter the URL names, kept whole in the URL, and `filter`, the part of it this page can apply:
 * the packages and tags it lists, each of which has a chip to turn it off. Leaving for the other
 * release page keeps a package or tag only that one lists.
 */
function useReleaseFilter(id: string, packages: ReadonlySet<string>, tags: ReadonlySet<Tag>) {
  const [wanted, setWanted] = useState<Filter>(readFilter);
  const filter = useMemo(
    () => ({
      ...wanted,
      packages: wanted.packages.filter((p) => packages.has(p)),
      tags: wanted.tags.filter((t) => tags.has(t)),
    }),
    [wanted, packages, tags],
  );

  // Back or Forward to the other release page fires popstate here before that page mounts.
  useWindowEvent('popstate', () => {
    if (currentPage() === id) setWanted(readFilter());
  });

  const togglePackage = useCallback((name: string) => {
    setWanted((f) => ({ ...f, packages: toggled(f.packages, name) }));
  }, []);
  const toggleTag = useCallback((tag: Tag) => {
    setWanted((f) => ({ ...f, tags: toggled(f.tags, tag) }));
  }, []);
  const setVerbose = useCallback((verbose: boolean) => setWanted((f) => ({ ...f, verbose })), []);
  const clear = useCallback(() => setWanted((f) => ({ ...NO_FILTER, verbose: f.verbose })), []);
  return { wanted, filter, togglePackage, toggleTag, setVerbose, clear };
}

/** A release history, newest first, with its filter and `?v=` deep link. Each release's
 *  entries load when it is opened. `footer` follows the list however much of it is shown. */
export function ReleaseHistory({
  id,
  releases,
  title,
  description,
  empty,
  footer,
}: {
  /** This page's route id, so a history entry of the other release page is left alone. */
  id: string;
  releases: readonly ReleaseIndexEntry[];
  title: string;
  description: ReactNode;
  /** Said in place of the list when `releases` is empty. */
  empty: string;
  footer: ReactNode;
}) {
  const listed = useMemo(() => packagesIn(releases), [releases]);
  const known = useMemo(() => new Set(listed), [listed]);
  const knownTags = useMemo(() => tagsIn(releases), [releases]);
  const { wanted, filter, togglePackage, toggleTag, setVerbose, clear } = useReleaseFilter(id, known, knownTags);
  const [packageCounts, tagCounts] = useMemo(() => countsIn(releases, listed, filter), [releases, listed, filter]);
  // A release holding only fixes keeps its place in the list, with nothing under it.
  const shown = useMemo(() => {
    const verbose: Filter = { ...filter, verbose: true };
    return releases.filter((release) => release.shape.some((e) => matches(e, verbose)));
  }, [releases, filter]);
  const quiet = useMemo(() => {
    const packagesOnly: Filter = { packages: filter.packages, tags: [], verbose: true };
    return releases.reduce((n, r) => n + r.shape.filter((e) => isQuiet(e.tags) && matches(e, packagesOnly)).length, 0);
  }, [releases, filter]);

  /** The version the URL named at mount, kept in the URL while this view shows it. */
  const [version, setVersion] = useState(() => readVersion(releases));
  if (version !== null && !shown.some((r) => r.version === version)) setVersion(null);
  const [linked, setLinked] = useState(version);
  // The link is spent once the first render has opened its section: a section that a filter
  // change remounts later is not being linked to.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- consumes the deep link after the mount that used it
  useEffect(() => setLinked(null), []);

  useEffect(() => {
    writeParams(wanted, version);
  }, [wanted, version]);
  // The params are this view's: the page navigated to next keeps the rest of the query, not them.
  // The other release page reads the same filter, so it keeps them.
  useEffect(
    () => () => {
      if (!isReleasesPage(currentPage())) writeParams(NO_FILTER, null);
    },
    [],
  );
  const following = linked !== null && shown.some((r) => r.version === linked);

  if (releases.length === 0) {
    return (
      <article className="ckd-demo ckd-releases">
        <header>
          <div className="ckd-eyebrow">Index</div>
          <h2>{title}</h2>
          <p className="ckd-desc">{empty}</p>
        </header>
        {footer}
      </article>
    );
  }

  const matched = shown.reduce((n, r) => n + r.shape.filter((e) => matches(e, filter)).length, 0);
  const summary = describeFilter(filter, matched);

  return (
    <article className="ckd-demo ckd-releases">
      <header>
        <div className="ckd-eyebrow">Index</div>
        <h2>{title}</h2>
        <p className="ckd-desc">{description}</p>

        <ReleaseFilter
          filter={filter}
          packageCounts={packageCounts}
          tagCounts={tagCounts}
          quiet={quiet}
          onVerbose={setVerbose}
          onTogglePackage={togglePackage}
          onToggleTag={toggleTag}
          onClear={clear}
        />

        {summary ? (
          <p className={`ckd-release-matched ${num.numeric}`} aria-live="polite">
            {summary}
          </p>
        ) : null}
      </header>

      {shown.length === 0 ? (
        <p className="ckd-desc">No changes match that filter.</p>
      ) : (
        shown.map((release, i) => (
          <ReleaseSection
            key={release.version}
            release={release}
            lead={i === 0}
            target={release.version === linked}
            held={following && i === 0 && release.version !== linked}
            filter={filter}
            onTogglePackage={togglePackage}
            onToggleTag={toggleTag}
          />
        ))
      )}
      {footer}
    </article>
  );
}
