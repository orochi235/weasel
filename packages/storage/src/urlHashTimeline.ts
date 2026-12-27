import { fragmentOf, parseFragment, type Records } from './urlFragment';

/**
 * How long after a fragment is first seen the `hashchange` events of the navigations before it may still come. They
 * are queued by then, so any later task would do if timers and events shared a queue, which nothing promises.
 */
const UNHEARD_MS = 250;

/** A fragment the page was seen at, and the edits made there. */
interface Sight {
  /** The fragment as it was found. */
  seen: string;
  /** Its records; null for one that holds something else, where they are those of the navigations before it. */
  records: Records | null;
  /** The fragment the edits have left in the URL. */
  written: string;
  /** The last edit of each key, deletes in the order first made. */
  edits: Map<string, string | undefined>;
  /** Whether any edit was a set. */
  set: boolean;
  /** Whether every event of a navigation before it has had time to come. */
  aged: boolean;
}

/** The records at one point of a timeline, and the fragment that keeps them. */
interface Point {
  records: Records;
  fragment: string;
}

/** The page's fragments in the order it was at them, from the last navigation heard of, with the edits made at each.
 *  A navigation changes the URL at once and is heard of later, so an edit over an anchor may be made before the
 *  records it goes over are known; what the timeline holds is worked out again as each event names them. */
export interface UrlHashTimeline {
  /** The records and the fragment to keep them, as far as is known. */
  now(): Point;
  /** The page is at `fragment`. Does nothing when it was already. */
  look(fragment: string): void;
  /** What `now` answers with `key` set to `raw`, or deleted, once `commit` is called. */
  edited(key: string, raw: string | undefined): Point & { commit(): void };
  /** The URL has taken `now().fragment`. */
  landed(): void;
  /** A navigation from one fragment to another is heard of. */
  heard(from: string, to: string): void;
  /** No event is on its way any more. */
  allHeard(): void;
}

export function createUrlHashTimeline(): UrlHashTimeline {
  /** The records before the first of `sights`. */
  let base: Records = new Map();
  /** The fragment the last navigation heard of went to, or that a sight since settled left; null before either. */
  let at: string | null = null;
  let sights: Sight[] = [];
  /** Where the URL is. */
  let here: string | null = null;

  const pointAt = (list: Sight[]): Point => {
    let point: Point = { records: base, fragment: here ?? '' };
    for (const sight of list) point = after(point.records, sight);
    return point;
  };

  function open(fragment: string): Sight {
    const sight: Sight = {
      seen: fragment,
      records: parseFragment(fragment),
      written: fragment,
      edits: new Map(),
      set: false,
      aged: false,
    };
    // Over records of the fragment's own, nothing before it matters.
    sights = sight.records ? [sight] : [...sights, sight];
    setTimeout(() => {
      sight.aged = true;
      settle();
    }, UNHEARD_MS);
    return sight;
  }

  /** Take the first `count` sights into `base`. */
  function pass(count: number): void {
    for (const sight of sights.splice(0, count)) {
      base = after(base, sight).records;
      at = sight.written;
    }
  }

  /** Take in every sight no event can change, but one whose fragment the URL has yet to take. */
  function settle(): void {
    while (sights[0]?.aged && (sights.length > 1 || pointAt(sights).fragment === here)) pass(1);
  }

  /** Whether a navigation between these fragments came after `sight`. */
  function follows(sight: Sight, from: string, to: string): boolean {
    if (sight.written !== from) return false;
    // An edit can put back the fragment that the navigation to `sight` left.
    const reached = at === sight.seen;
    return reached || !(at === null ? to === sight.seen : at === from);
  }

  return {
    now: () => pointAt(sights),
    look: (fragment) => {
      if (fragment === here) return;
      here = fragment;
      open(fragment);
    },
    edited: (key, raw) => {
      const sight = sights.at(-1) ?? open(here ?? '');
      const edits = new Map(sight.edits).set(key, raw);
      const set = sight.set || raw !== undefined;
      return {
        ...pointAt([...sights.slice(0, -1), { ...sight, edits, set }]),
        commit: () => Object.assign(sight, { edits, set }),
      };
    },
    landed: () => {
      here = pointAt(sights).fragment;
      const last = sights.at(-1);
      if (last) last.written = here;
      settle();
    },
    heard: (from, to) => {
      const left = sights.findIndex((sight) => follows(sight, from, to));
      if (left >= 0) pass(left + 1);
      else if (from !== at) {
        // The page was at `from` unseen, by a `pushState` perhaps, which sends no event of its own.
        pass(Math.max(0, sights.findIndex((sight) => sight.seen === to)));
        base = parseFragment(from) ?? base;
      }
      base = parseFragment(to) ?? base;
      at = to;
      if (sights.length === 0) base = parseFragment(here ?? '') ?? base;
    },
    allHeard: () => {
      for (const sight of sights) sight.aged = true;
      settle();
    },
  };
}

/** The records once `sight` and its edits come after `records`, and the fragment then. */
function after(records: Records, { seen, records: own, edits, set }: Sight): Point {
  const next = new Map(own ?? records);
  // An anchor stays as it is until there is a record to write.
  let written = set;
  for (const [key, raw] of edits) {
    if (raw !== undefined) next.set(key, raw);
    else if (next.delete(key) && (own || next.size > 0)) written = true;
  }
  return { records: next, fragment: written ? fragmentOf(next) : seen };
}
