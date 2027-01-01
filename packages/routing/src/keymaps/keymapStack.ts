/**
 * The keymaps open on one surface, innermost last. A level opened by a held
 * leader stays open until that leader comes up; any other closes on the next
 * input. Closes made during one raw input apply when it ends, so the `key` and
 * `keyHeld` forms of a keystroke both see the keymap they arrived to.
 */
import { createEmitter } from '@weasel-js/registry';
import type { GestureBinding } from '../interactions/actions/binding';
import type { Contribution } from '../contributions/types';

/** What a key no open keymap binds does: `'modal'` swallows it and leaves the
 *  keymap open; `'cascade'` closes the keymap and dispatches it as if none were. */
export type KeymapUnbound = 'modal' | 'cascade';

/** What holds a level opened with `{ hold: true }` open: no key releases it, so it closes on Escape. */
export const KEYMAP_HOLD = 'hold';

/** One open level of a {@link KeymapStack}. */
export interface OpenKeymap {
  readonly id: string;
  readonly label: string;
  /** The keymap's bindings, for a hint to list: its installed entry's as they are now, or else those it was opened
   *  with. */
  readonly bindings: readonly GestureBinding[];
  /** The gesture id of the leader holding this level open, while it is held,
   *  or {@link KEYMAP_HOLD}. */
  readonly heldBy?: string;
  /** Whether input arrived while the leader was held, so its release closes the level. */
  readonly usedWhileHeld: boolean;
}

/** What the keymaps made of the raw input in progress: `'taken'` when one of
 *  them handled it, `'cascaded'` when it went on past them, `null` before either. */
export type KeymapVerdict = 'taken' | 'cascaded' | null;

/** The keymaps open on one surface, innermost last; a canvas's `keymaps` dep. */
export interface KeymapStack {
  /** Every open level, outermost first. */
  open(): readonly OpenKeymap[];
  innermost(): OpenKeymap | null;
  /** Open a level. `heldBy` names what holds it open; `bindings` are what a hint lists. */
  push(id: string, label: string, opts?: { heldBy?: string; bindings?: readonly GestureBinding[] }): void;
  /** Mark the levels the last raw input opened as held by `heldBy`: the key
   *  that opened them is still down. False when it opened none. */
  holdOpened(heldBy: string): boolean;
  /** The leader `heldBy` came up: close its level, those above it and the
   *  tapped ones beneath it if input arrived meanwhile, else leave it open
   *  for one more input. */
  release(heldBy: string): void;
  /** Close the innermost level: Escape. Inside `batch` that is the innermost now which no earlier close of the
   *  input took; levels opened after the call stay. The close is input for the held levels left, which it marks used,
   *  but for those this same input opened. */
  closeInnermost(): void;
  /** One of the keymaps took this input, or, with `passed`, a pointer stroke went on past them.
   *  Marks held levels used and closes once-levels down to the innermost held one. A level this input opened stays;
   *  so do the tapped levels beneath it when a keymap's own binding opened it, but not when the input went past them. */
  inputSeen(passed?: boolean): void;
  /** A key no keymap binds was swallowed: held levels count it as input, and nothing closes. */
  swallowed(): void;
  /** A gesture in flight took this keystroke ahead of the keymaps, as Escape canceling it: the keystroke is spent,
   *  held levels count it as input, and nothing closes. */
  spent(): void;
  /** This input went on past the keymaps: as `inputSeen(true)`, remembered as a cascade. */
  cascaded(): void;
  /** What the keymaps made of the input in progress. */
  verdict(): KeymapVerdict;
  /** Close every level and drop queued closes. */
  closeAll(): void;
  /** How many levels have ever been opened, a keymap started over included: an input opened one if this moved across
   *  it, whatever the innermost id says. Optional for a stack of the host's own, which then never reports one. */
  openings?(): number;
  /** Run `fn` as one raw input: closes made inside apply when it returns. Nests. */
  batch<T>(fn: () => T): T;
  subscribe(listener: () => void): () => void;
  getVersion(): number;
}

interface Level {
  id: string;
  label: string;
  bindings: readonly GestureBinding[];
  heldBy?: string;
  usedWhileHeld: boolean;
  /** Which push opened it: ids repeat, and an edit replaces the object. */
  opening: number;
  /** The raw input it opened in, or `null` for one opened outside any. */
  openedIn: number | null;
}

/** Work held until the raw input ends. */
interface Deferred {
  run: () => void;
  /** The level it closes, by its `opening`. */
  closes?: number;
}

/** The raw input in progress, and the work it holds until it ends. */
function createInput() {
  let depth = 0;
  let pending: Deferred[] = [];
  return {
    running: () => depth > 0,
    /** Whether a queued close has already taken the level `opening`. */
    closing: (opening: number) => pending.some((op) => op.closes === opening),
    later(op: Deferred): void {
      if (depth > 0) pending.push(op);
      else op.run();
    },
    drop(): void { pending = []; },
    /** Run `fn` as one input, or as part of the one in progress; `edge` runs as an outermost one starts and ends. */
    batch<T>(fn: () => T, edge: { start(): void; end(): void }): T {
      if (depth === 0) edge.start();
      depth++;
      try {
        return fn();
      } finally {
        depth--;
        if (depth === 0) {
          // Applied as part of this input, so a level it opened is still exempt.
          depth = 1;
          // One at a time off the live queue: a subscriber may queue more, or drop the rest with `closeAll`.
          try { for (let op = pending.shift(); op; op = pending.shift()) op.run(); } finally { depth = 0; pending = []; }
          edge.end();
        }
      }
    },
  };
}

/** The installed entries a {@link FollowingKeymapStack} reads its levels' bindings and labels from. */
export type InstalledKeymaps = ReadonlyMap<string, Pick<Contribution<unknown>, 'bindings' | 'eligibility' | 'presentation'>>;

/** A {@link KeymapStack} whose open levels show what their installed keymap entries say now. */
export interface FollowingKeymapStack extends KeymapStack {
  /** The installed entries changed: each open level, and each one opened from here on, whose id names an installed
   *  keymap entry takes that entry's bindings and label. Uninstalling an entry closes its level and any above it.
   *  A level whose entry was never installed keeps what it was opened with. */
  follow(entries: InstalledKeymaps): void;
}

/** What the installed entry `id` says a level of it shows, or `null` where none is installed as a keymap. */
function installedOf(entries: InstalledKeymaps, id: string): { label?: string; bindings: readonly GestureBinding[] } | null {
  const entry = entries.get(id);
  if (!entry?.eligibility.keymap) return null;
  const label = entry.presentation?.label;
  return { bindings: entry.bindings ?? [], ...(label !== undefined ? { label } : {}) };
}

const sameBindings = (a: readonly GestureBinding[], b: readonly GestureBinding[]): boolean =>
  a === b || (a.length === b.length && a.every((x, i) => x === b[i]));

/** An empty {@link KeymapStack}. `useGestureDispatcher` makes one per surface. */
export function createKeymapStack(): KeymapStack {
  return createFollowingKeymapStack();
}

/** {@link createKeymapStack}, following its installed entries: what `useGestureDispatcher` keeps. */
export function createFollowingKeymapStack(): FollowingKeymapStack {
  let levels: Level[] = [];
  let version = 0;
  const changed = createEmitter();
  const input = createInput();
  let serial = 0;
  let openings = 0;
  let verdict: KeymapVerdict = null;
  let snapshot: readonly OpenKeymap[] = [];
  let installed: InstalledKeymaps = new Map();

  const notify = (): void => {
    snapshot = levels.map(({ openedIn: _, opening: __, ...rest }) => Object.freeze({ ...rest }));
    version++;
    changed.emit();
  };

  /** Count input against every held level `counts`; true when one had none yet. */
  const markUsed = (counts?: (l: Level) => boolean): boolean => {
    const before = levels;
    levels = withUsed(levels, counts);
    return levels !== before;
  };

  /** Levels opened by this very input: the leader that opened one is part of the input, not the input it was opened
   *  for. It is still input for the held levels beneath. */
  const openedNow = (l: Level): boolean => l.openedIn === serial && input.running();

  /** `passed`: the input went on past the keymaps rather than through the innermost's own binding. */
  const settle = (passed: boolean): void => {
    const before = levels;
    const first = levels.findIndex(openedNow);
    if (first !== -1) {
      const used = markUsed((l) => !openedNow(l));
      // Went past the keymaps beneath into another's leader: that was their next input too. A nested leader stacks.
      if (passed) {
        const beneath = withoutTapped(levels.slice(0, first));
        if (beneath.length < first) levels = [...beneath, ...levels.slice(first)];
      }
      if (used || levels !== before) notify();
      return;
    }
    const used = markUsed();
    levels = withoutTapped(levels);
    if (used || levels !== before) notify();
  };

  return {
    open: () => snapshot,
    innermost: () => snapshot.at(-1) ?? null,
    push: (id, given, opts) => {
      const heldBy = opts?.heldBy;
      const now = installedOf(installed, id);
      const bindings = now?.bindings ?? opts?.bindings ?? [];
      const label = now?.label ?? given;
      // Opening a keymap that is already open starts it over rather than stacking a copy.
      const open = levels.findIndex((l) => l.id === id);
      if (open !== -1) levels = levels.slice(0, open);
      levels = [...levels, { id, label, bindings, ...(heldBy !== undefined ? { heldBy } : {}), usedWhileHeld: false, opening: ++openings, openedIn: input.running() ? serial : null }];
      if (input.running()) verdict = 'taken';
      notify();
    },
    holdOpened: (heldBy) => {
      let held = false;
      levels = levels.map((l) => {
        if (l.openedIn !== serial || l.heldBy !== undefined) return l;
        held = true;
        return { ...l, heldBy };
      });
      if (held) notify();
      return held;
    },
    release: (heldBy) => {
      const i = levels.findIndex((l) => l.heldBy === heldBy);
      if (i === -1) return;
      // One leader can hold every level the input it went down with opened.
      if (levels.some((l) => l.heldBy === heldBy && l.usedWhileHeld)) {
        // The input it was held for was the next input of the tapped levels beneath it too.
        levels = levels.slice(0, i);
        levels = withoutTapped(levels);
      } else levels = levels.map((l) => (l.heldBy === heldBy ? { ...l, heldBy: undefined } : l)).map(dropUndefinedHeld);
      notify();
    },
    closeInnermost: () => {
      if (input.running()) verdict = 'taken';
      const target = levels.filter((l) => !input.closing(l.opening)).at(-1);
      if (!target) return;
      const { opening } = target;
      input.later({
        closes: opening,
        run: () => {
          const left = levels.filter((l) => l.opening !== opening);
          if (left.length === levels.length) return;
          // Escape is input for the held levels it leaves, but for those this same input opened.
          levels = withUsed(left, (l) => !openedNow(l));
          notify();
        },
      });
    },
    inputSeen: (passed = false) => {
      if (input.running()) verdict ??= 'taken';
      input.later({ run: () => { settle(passed); } });
    },
    cascaded: () => {
      if (input.running()) verdict = 'cascaded';
      input.later({ run: () => { settle(true); } });
    },
    swallowed: () => {
      if (markUsed()) notify();
    },
    spent: () => {
      if (input.running()) verdict ??= 'taken';
      if (markUsed()) notify();
    },
    verdict: () => verdict,
    openings: () => openings,
    closeAll: () => {
      input.drop();
      if (levels.length === 0) return;
      levels = [];
      notify();
    },
    follow: (entries) => {
      const previous = installed;
      installed = entries;
      const removed = levels.find((l) => installedOf(previous, l.id) && !installedOf(entries, l.id));
      input.later({
        ...(removed ? { closes: removed.opening } : {}),
        run: () => {
          const index = removed ? levels.findIndex((l) => l.opening === removed.opening) : -1;
          let differs = index >= 0;
          if (differs) levels = levels.slice(0, index);
          levels = levels.map((l) => {
            const now = installedOf(installed, l.id);
            if (!now) return l;
            const label = now.label ?? l.label;
            if (label === l.label && sameBindings(now.bindings, l.bindings)) return l;
            differs = true;
            return { ...l, label, bindings: now.bindings };
          });
          if (differs) notify();
        },
      });
    },
    batch: (fn) => input.batch(fn, { start: () => { serial++; verdict = null; }, end: () => { verdict = null; } }),
    subscribe: changed.subscribe,
    getVersion: () => version,
  };
}

/** `levels` down to the innermost held one, or `levels` itself when that is on top. */
function withoutTapped(levels: Level[]): Level[] {
  let n = levels.length;
  while (n > 0 && levels[n - 1]!.heldBy === undefined) n--;
  return n === levels.length ? levels : levels.slice(0, n);
}

function dropUndefinedHeld(l: Level): Level {
  if (l.heldBy !== undefined) return l;
  const { heldBy: _, ...rest } = l;
  return rest;
}

/** `levels` with input counted against every held one `counts`, or `levels` itself when each had some already. */
function withUsed(levels: Level[], counts: (l: Level) => boolean = () => true): Level[] {
  const unused = (l: Level) => l.heldBy !== undefined && !l.usedWhileHeld && counts(l);
  return levels.some(unused) ? levels.map((l) => (unused(l) ? { ...l, usedWhileHeld: true } : l)) : levels;
}
