import { isPlainObject, stableStringify as coreStableStringify } from '@weasel-js/core';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { SchemaDescription } from './schema.ts';

export const PROTOCOL_VERSION = 2;

/** The workshop's toolbar globals as a story reads them, by name. */
export type StoryGlobals = Readonly<Record<string, unknown>>;
/** How a story sits in its frame. */
export type StoryLayout = 'centered' | 'padded' | 'fullscreen';
/** The layout a story takes when it names none, in either story format. */
export const DEFAULT_LAYOUT: StoryLayout = 'padded';
/** A frame size a story asks for, in CSS pixels. */
export interface StoryViewport {
  width: number;
  height: number;
}
/** Where a frame's fault happened: loading the story, rendering it, or reading a message. */
export type FaultPhase = 'import' | 'render' | 'protocol';

/** One custom property as the frame found it. */
export interface CssVarReport {
  name: string;
  value: string;
  /** Whether a `vars.set` override is in force on it. */
  overridden: boolean;
  /** Whether the story reads it, directly or through another property it reads. */
  used: boolean;
  /** A theme token no stylesheet or inline style references, resolved only so the panel shows the trial's own value. */
  unreferenced?: boolean;
}

/** Visibility and validation answers, keyed by the config they were computed for. */
export interface ConfigAnswers {
  /** `configKey(config)` of the config the frame evaluated. */
  configKey: string;
  hidden: string[];
  errors: Record<string, string[]>;
  /** The paths whose own `.enableIf` predicate, written as code, does not hold. */
  disabled?: string[];
  /** What each auto leaf's `autoResolve` computes, by path, where that crosses a port. */
  resolved?: Record<string, unknown>;
}

/** One element axe faulted on, inside the frame's own document. */
export interface A11yNode {
  /** The CSS selectors, outermost first, that reach the element in the frame. */
  target: readonly string[];
  html: string;
  failureSummary?: string;
  /** On a node axe could not decide: why, as axe's message key (`bgOverlap`, `pseudoContent`, …) and its own sentence. */
  reason?: { key?: string; message?: string };
}

/** One axe rule's outcome on the story, with the elements it names. */
export interface A11yFinding {
  id: string;
  impact: 'minor' | 'moderate' | 'serious' | 'critical' | null;
  help: string;
  helpUrl: string;
  description: string;
  nodes: readonly A11yNode[];
}

/** What axe found on one story: the rules it failed, and the ones it could not decide. */
export interface A11yReport {
  violations: readonly A11yFinding[];
  incomplete: readonly A11yFinding[];
  /** Rules that passed, and rules no element on the page could be judged by. */
  passes: number;
  inapplicable: number;
}

/** What an axe run in the frame came back with. */
export type A11yOutcome = { ok: true; report: A11yReport } | { ok: false; message: string };

/** A message the workshop sends a story's frame. */
export type ToFrame =
  | { type: 'init'; config: unknown; state: unknown; globals: StoryGlobals }
  /** What changed of the inputs `init` sent, in one message so the frame renders them together. A key it lacks is unchanged;
   *  one holding `undefined` changed to that. */
  | { type: 'inputs'; config?: unknown; state?: unknown; globals?: StoryGlobals }
  | { type: 'vars.set'; name: string; value: string | null }
  /** Run axe over the story's own subtree. Answered by `a11y` carrying the same `id`. */
  | { type: 'a11y.run'; id: string }
  /** Outlines the elements each `A11yNode.target` reaches, in place of the last ones; an empty list clears. */
  | { type: 'a11y.highlight'; targets: readonly (readonly string[])[] }
  /** Scrolls the frame document to `left`, `top` in CSS px: a lens's copy following its trial's frame. */
  | { type: 'scroll'; left: number; top: number }
  /** Runs the story's action leaf at `path`, whose button was pressed in the workshop. */
  | { type: 'action'; path: string };

/** A message a story's frame sends the workshop. */
export type FromFrame =
  /** `globals` are the ones the story declares for itself, which win over the workshop's; absent where it declares none. */
  | { type: 'ready'; schema: SchemaDescription; layout: StoryLayout; viewport: StoryViewport | null; globals?: StoryGlobals }
  /** Sent once, when the story's first render after `init` has committed. */
  | { type: 'rendered' }
  | { type: 'answers'; answers: ConfigAnswers }
  | { type: 'setConfig'; path: string; value: unknown }
  /** `seq` is how many `init` and `inputs` messages the frame had received when it wrote `state`; `seed` marks the opening
   *  state the frame made for a trial that had none. */
  | { type: 'setState'; state: unknown; seq: number; seed?: true }
  | { type: 'vars'; vars: CssVarReport[] }
  /** Asks the shell to show story `id` in this frame's trial in place of what it shows now. */
  | { type: 'open'; id: string }
  | ({ type: 'a11y'; id: string } & A11yOutcome)
  /** Where the frame document stands, in CSS px: sent once after `ready`, then whenever it scrolls. */
  | { type: 'scroll'; left: number; top: number }
  /** `seq`, on a render fault only: how many `init` and `inputs` messages the frame had received. */
  /** `action` is the path of the action leaf that threw, on a fault that left the story on screen. */
  | { type: 'fault'; phase: FaultPhase; message: string; stack?: string; seq?: number; action?: string };

export interface Envelope<M> {
  v: number;
  msg: M;
}

/** Posted on the frame's window with the port transferred alongside it, as a `PortHandoff`. */
export const PORT_HANDOFF = 'weaselforge:port';

/** What the shell posts with the port: `id` names what the frame shows, a story or an index. */
export interface PortHandoff {
  type: typeof PORT_HANDOFF;
  id: string;
}

/** Posted by a frame document to its parent as soon as its entry runs, asking for a port. */
export const FRAME_HELLO = 'weaselforge:hello';

export { stableStringify } from '@weasel-js/core';

/** A number JSON cannot write, which it would write as `null`. */
const unwritable = (v: unknown): v is number => typeof v === 'number' && !Number.isFinite(v);

/** Whether `probe`, a built-in's own method, takes `v`: true of that built-in from any realm, where `instanceof` knows
 *  only this one's. */
const answers = (probe: () => unknown): boolean => {
  try {
    probe();
    return true;
  } catch {
    return false;
  }
};
const getterOf = (proto: object, key: string) => Object.getOwnPropertyDescriptor(proto, key)!.get!;
const mapSize = getterOf(Map.prototype, 'size');
const setSize = getterOf(Set.prototype, 'size');
const regexpSource = getterOf(RegExp.prototype, 'source');
const viewLength = getterOf(DataView.prototype, 'byteLength');
export const isDataView = (v: object): v is DataView => answers(() => viewLength.call(v));
const byteLength = getterOf(ArrayBuffer.prototype, 'byteLength');
const resizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')?.get;
const maxByteLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'maxByteLength')?.get;
export const isMap = (v: object): v is Map<unknown, unknown> => answers(() => mapSize.call(v));
export const isSet = (v: object): v is Set<unknown> => answers(() => setSize.call(v));
export const isDate = (v: object): v is Date => answers(() => Date.prototype.getTime.call(v));
export const isBuffer = (v: object): v is ArrayBuffer => answers(() => byteLength.call(v));
export const isRegExp = (v: object): v is RegExp => answers(() => regexpSource.call(v));

export const isCloneBuiltin = (value: object): boolean =>
  isDate(value) || isRegExp(value) || isMap(value) || isSet(value) || isBuffer(value) || ArrayBuffer.isView(value);

/** Whether a list has a value at every index and no named field, so that its members alone say all of it. */
const isDense = (list: readonly unknown[]): boolean => {
  const keys = Object.keys(list);
  return keys.length === list.length && keys.every((key, i) => key === String(i));
};

const tag = (type: string, value: unknown) => ({ $type: type, value });

/**
 * `stableStringify` of a config, with what JSON writes as `null` or `{}` written apart: `Infinity`, `-Infinity`, and
 * `NaN`, an `undefined` member of a list, a Map, or a Set, and a Map's, a Set's, a RegExp's, a buffer's, or a typed
 * array's contents, and where a view sits in its buffer, so two configs that differ only there are two configs. Answers and frame-local args are keyed by it.
 */
export function configKey(config: unknown): string {
  return coreStableStringify(taggedClone(config, 'sorted'));
}

/** Tag cloneable values for a key in sorted or original order, or compare only their contents. */
export function taggedClone(value: unknown, order: 'sorted' | 'ordered' | 'contents'): unknown {
  const full = order !== 'contents';
  const sorted = order === 'sorted';
  const references = new Map<object, number>();
  const seen = new Map<object, unknown>();
  const member = (v: unknown): unknown => (v === undefined ? tag('undefined', null) : tagged(v));
  const tagged = (v: unknown): unknown => {
    if (full && v === undefined) return tag('undefined', null);
    if (full && Object.is(v, -0)) return tag('number', '-0');
    if (unwritable(v)) return tag('number', String(v));
    if (v === null || typeof v !== 'object') return v;
    if (sorted) {
      const id = references.get(v);
      if (id !== undefined) return tag('reference', id);
      references.set(v, references.size);
    }
    if (seen.has(v)) return seen.get(v);
    if (!Array.isArray(v) && !isPlainObject(v)) {
      if (isMap(v)) {
        const entries: unknown[] = [];
        seen.set(v, tag('map', entries));
        for (const [key, value] of v) entries.push([member(key), member(value)]);
        return seen.get(v);
      }
      if (isSet(v)) {
        const members: unknown[] = [];
        seen.set(v, tag('set', members));
        for (const value of v) members.push(member(value));
        return seen.get(v);
      }
      // Each kept in `seen`, so an object met twice is one tag object twice and its sharing survives the clone.
      const once = (held: unknown): unknown => (seen.set(v, held), held);
      if (isDate(v)) return once(tag('date', tagged(v.getTime())));
      if (isRegExp(v)) return once(tag('regexp', String(v)));
      if (isBuffer(v)) {
        const bytes = [...new Uint8Array(v)];
        return once(tag('ArrayBuffer', full && resizable?.call(v) ? { bytes, maxByteLength: maxByteLength?.call(v) } : bytes));
      }
      if (ArrayBuffer.isView(v)) {
        // A clone brings the whole buffer along, which the story can read through its view and share between two.
        if (full && isBuffer(v.buffer)) {
          return once(tag(v.constructor.name, [tagged(v.buffer), v.byteOffset, 'length' in v ? v.length : v.byteLength]));
        }
        const members = !('length' in v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : v;
        return once(tag(v.constructor.name, [...(members as unknown as Iterable<unknown>)].map(tagged)));
      }
      return v;
    }
    if (full && Array.isArray(v) && !isDense(v)) {
      const entries: Record<string, unknown> = {};
      const held = tag('array', [v.length, entries]);
      seen.set(v, held);
      const keys = Object.keys(v);
      if (sorted) keys.sort();
      for (const key of keys) setOwn(entries, key, member(getOwn(v as unknown as Record<string, unknown>, key)));
      return held;
    }
    const out: unknown[] | Record<string, unknown> = Array.isArray(v) ? [] : {};
    // An object of the config's own with a `$type` key is tagged too, so it never reads as one of the tags above.
    const held = !Array.isArray(v) && Object.hasOwn(v, '$type') ? tag('object', out) : out;
    seen.set(v, held);
    if (Array.isArray(out)) for (const value of v as unknown[]) out.push(member(value));
    else {
      const entries = Object.entries(v);
      if (sorted) entries.sort(([a], [b]) => (a < b ? -1 : 1));
      for (const [key, member] of entries) setOwn(out, key, tagged(member));
    }
    return held;
  };
  return tagged(value);
}
