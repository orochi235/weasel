import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  type ChangelogEntry,
  countGroups,
  type Filter,
  GROUPS,
  groupOf,
  matches,
  type ReleaseIndexEntry,
  type Tag,
} from '@shared/releases';
import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { isoDay } from './isoDay';
import { ReleaseEntry } from './ReleaseEntry';

/** Matches the `UNRELEASED` label the changelogs plugin stamps on pending changesets. */
const UNRELEASED = 'Unreleased';

/** How many entries a release that opens itself may hold before it waits to be asked for them. */
const DEFER_OVER = 100;

/** How many fixes or internal changes are listed outright; more wait behind a fold, to be mounted once opened. */
const FOLD_OVER = 100;

/** Entries already fetched, so a release opened twice renders at once the second time. */
const loaded = new WeakMap<ReleaseIndexEntry, ChangelogEntry[]>();

/**
 * A release's entries, fetched the first time it is open. A failed fetch is thrown during render, so
 * the page boundary shows it, and reloads once for a chunk a deploy removed.
 */
function useEntries(release: ReleaseIndexEntry, open: boolean): ChangelogEntry[] | null {
  const [fetched, setEntries] = useState<ChangelogEntry[] | null>(null);
  // A fetch that finished while the release was closed is in `loaded` though not in state.
  const entries = fetched ?? loaded.get(release) ?? null;
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  if (failure) throw failure.error;
  useEffect(() => {
    if (!open || entries) return;
    let live = true;
    release.load().then(
      (list) => {
        loaded.set(release, list);
        if (live) setEntries(list);
      },
      (error: unknown) => {
        if (live) setFailure({ error });
      },
    );
    return () => {
      live = false;
    };
  }, [open, entries, release]);
  return entries;
}

/**
 * One version of the history. Its entries are fetched and mounted only while it is open: the
 * whole history is megabytes of prose and tens of thousands of elements. The cost is that
 * find-in-page cannot reach a closed one.
 */
export function ReleaseSection({
  release,
  lead,
  target,
  held = false,
  filter,
  onTogglePackage,
  onToggleTag,
}: {
  release: ReleaseIndexEntry;
  /** First in the list as filtered: open whenever it becomes so. */
  lead: boolean;
  /** Named by the URL: opened and scrolled to on mount. */
  target: boolean;
  /** A deep link names a release below this one: wait to be asked for entries, so nothing above
   *  the target grows after it is scrolled to (WebKit does not anchor the scroll). */
  held?: boolean;
  filter: Filter;
  onTogglePackage: (name: string) => void;
  onToggleTag: (tag: Tag) => void;
}) {
  const [open, setOpen] = useState(lead || target);
  // The lead opens itself, so it shows its highlights and counts and fetches its entries only when
  // asked: a major release's are megabytes. A deep link, a filter or a reader's own click wants them.
  const [asked, setAsked] = useState(!lead || target || release.shape.length <= DEFER_OVER);
  const filtered = filter.packages.length > 0 || filter.tags.length > 0;
  // Held until the reader asks or changes the filter.
  const [heldUnder, setHeldUnder] = useState(held ? filter : null);
  const holding = heldUnder === filter;
  const full = loaded.has(release) || (!holding && (asked || filtered));
  const counts = countGroups(release.shape, filter);
  const quietOnly = counts.length === 0 && release.shape.length > 0;
  const ref = useRef<HTMLDetailsElement>(null);
  const entries = useEntries(release, open && full && !quietOnly);

  const [wasLead, setWasLead] = useState(lead);
  if (lead !== wasLead) {
    setWasLead(lead);
    if (lead) setOpen(true);
  }

  // Only the version in the URL at mount is a deep link.
  const [scrollTo] = useState(target);
  useEffect(() => {
    if (scrollTo) ref.current?.scrollIntoView({ block: 'start' });
  }, [scrollTo]);

  // A picked fix is a highlight though its group is not listed.
  const highlights = release.highlights.filter((h) => matches(h, { ...filter, verbose: true }));

  return (
    <details
      ref={ref}
      className={`ckd-release${release.version === UNRELEASED ? ' is-unreleased' : ''}`}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="ckd-release-summary">
        <h3 className={`ckd-release-version ${num.numeric}`}>{release.version}</h3>
        {release.date && isoDay(release.date) ? (
          <time className={`ckd-release-date ${num.numeric}`} dateTime={release.date}>
            {isoDay(release.date)}
          </time>
        ) : release.version === UNRELEASED ? (
          <span className="ckd-release-date">merged, not yet published</span>
        ) : null}
        <ReleaseCount counts={counts} />
      </summary>

      {open ? (
        <>
          {highlights.length > 0 ? (
            <div className="ckd-release-highlights">
              <p className="ckd-release-highlights-label">
                {release.curated ? 'Highlights' : 'Top changes (not curated)'}
              </p>
              <ul>
                {highlights.map((h) => (
                  <li key={h.id} dangerouslySetInnerHTML={{ __html: h.titleHtml }} />
                ))}
              </ul>
            </div>
          ) : null}
          {quietOnly ? (
            <p className="ckd-release-matched">{QUIET_ONLY}.</p>
          ) : !full ? (
            <Button className="ckd-release-show-all" onClick={() => {
              setAsked(true);
              setHeldUnder(null);
            }}>
              Show {countOf(counts)} {countOf(counts) === 1 ? 'change' : 'changes'}
            </Button>
          ) : entries ? (
            <Groups entries={entries} filter={filter} onTogglePackage={onTogglePackage} onToggleTag={onToggleTag} />
          ) : (
            <p className="ckd-release-matched">Loading…</p>
          )}
        </>
      ) : null}
    </details>
  );
}

const QUIET_ONLY = 'Fixes and internal changes only';

const countOf = (counts: readonly { count: number }[]): number => counts.reduce((sum, g) => sum + g.count, 0);

/** The release's total, with its per-group breakdown on a smaller line below. */
function ReleaseCount({ counts }: { counts: readonly { id: string; label: string; count: number }[] }) {
  const total = countOf(counts);
  if (total === 0) return <span className="ckd-release-count">{QUIET_ONLY}</span>;
  return (
    <span className={`ckd-release-count ${num.numeric}`}>
      <span className="ckd-release-total">
        {total} {total === 1 ? 'change' : 'changes'}
      </span>
      {counts.length > 1 ? (
        <span className="ckd-release-breakdown">
          {counts.map((g) => `${g.count} ${g.label.toLowerCase()}`).join(' · ')}
        </span>
      ) : null}
    </span>
  );
}

function Groups({
  entries,
  filter,
  onTogglePackage,
  onToggleTag,
}: {
  entries: readonly ChangelogEntry[];
  filter: Filter;
  onTogglePackage: (name: string) => void;
  onToggleTag: (tag: Tag) => void;
}) {
  const shown = entries.filter((e) => matches(e, filter));
  // A tag filter asks for exactly these entries, so folding them away would hide the answer.
  const fold = filter.tags.length === 0;
  return (
    <>
      {GROUPS.map((group) => {
        const members = shown.filter((e) => groupOf(e.tags) === group.id);
        if (members.length === 0) return null;
        const list = (
          <ul className="ckd-release-entries">
            {members.map((entry) => (
              <ReleaseEntry
                key={entry.id}
                entry={entry}
                filter={filter}
                onTogglePackage={onTogglePackage}
                onToggleTag={onToggleTag}
              />
            ))}
          </ul>
        );
        return group.quiet && fold && members.length > FOLD_OVER ? (
          <FoldedGroup key={group.id} label={group.label} count={members.length}>
            {list}
          </FoldedGroup>
        ) : (
          <section key={group.id} className="ckd-release-group">
            <h4 className="ckd-release-group-heading">{group.label}</h4>
            {list}
          </section>
        );
      })}
    </>
  );
}

/** A long list of fixes or internal changes: counted, and mounted only once opened. */
function FoldedGroup({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="ckd-release-group" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={num.numeric}>
        {label} ({count})
      </summary>
      {open ? children : null}
    </details>
  );
}
