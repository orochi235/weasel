// What the leak probe records and how it tells what a registration is held by.

export type LeakKind = 'listener' | 'timeout' | 'interval' | 'frame' | 'resize' | 'intersection' | 'mutation' | 'media';

export const LEAK_KINDS: readonly LeakKind[] = ['listener', 'timeout', 'interval', 'frame', 'resize', 'intersection', 'mutation', 'media'];

/** One registration still live: its kind, what it was made on, and where. */
export interface Live {
  kind: LeakKind;
  what: string;
  /** Where it was made. Formatted only when asked: formatting every registration's stack costs more than the tests. */
  stack(): string;
  /** Whether its target is still reachable without the tree that made it. */
  held(): boolean;
}

export type Scope = typeof globalThis & Record<string, unknown>;

export const stackHere = (): (() => string) => {
  const at = new Error();
  return () =>
    (at.stack ?? '')
      .split('\n')
      .slice(2)
      .filter((line) => !line.includes('node_modules') && !line.includes('leakProbe') && !line.includes('/testing/leak/'))
      .slice(0, 6)
      .join('\n');
};

/** The target each registration made on one is held by, weakly: the probe keeps no element alive. */
const targetOf = new WeakMap<Live, WeakRef<object>>();

/** A registration on `target`, held while the target is alive and reachable. */
export function onTarget(rec: Omit<Live, 'held'>, target: object): Live {
  const ref = new WeakRef(target);
  const live: Live = {
    ...rec,
    held: () => {
      const t = ref.deref();
      return t !== undefined && reachable(t);
    },
  };
  targetOf.set(live, ref);
  return live;
}

/** Whether `rec`'s target has been collected, so nothing can ever reach it again. */
export const collected = (rec: Live): boolean => targetOf.get(rec)?.deref() === undefined && targetOf.has(rec);

/** The fields that tell a window, a document and a node apart, whichever realm made them. */
interface Shaped {
  window?: unknown;
  closed?: boolean;
  frameElement?: { contentWindow?: unknown } | null;
  ownerDocument?: unknown;
  nodeType?: unknown;
  defaultView?: unknown;
  isConnected?: boolean;
  tagName?: unknown;
  className?: unknown;
}

const isWindow = (t: Shaped): boolean => t.window === t;
export const ambient = (key: 'window' | 'document'): unknown => (globalThis as Record<string, unknown>)[key];

export function nameOf(target: unknown): string {
  if (typeof target === 'object' && target !== null) {
    const t = target as Shaped;
    if (isWindow(t)) return target === ambient('window') ? 'window' : 'window (frame)';
    if (t.nodeType === 9) return target === ambient('document') ? 'document' : 'document (frame)';
    if (t.nodeType === 1 && typeof t.tagName === 'string') {
      const cls = typeof t.className === 'string' && t.className ? `.${t.className.split(' ')[0]}` : '';
      return `<${t.tagName.toLowerCase()}${cls}>`;
    }
  }
  return Object.prototype.toString.call(target);
}

function reachable(target: unknown): boolean {
  if (typeof target !== 'object' || target === null) return false;
  const t = target as Shaped;
  if (isWindow(t)) return isOpen(t);
  if (t.nodeType === 9) return target === ambient('document') || (t.defaultView != null && isOpen(t.defaultView));
  if (typeof t.nodeType === 'number') return t.isConnected === true && reachable(t.ownerDocument);
  return false;
}

export type Replace = <T extends object, K extends keyof T>(obj: T, key: K, value: T[K]) => void;

/**
 * What each part of the probe patches through: the global scope, the live set, a replacer `restore` undoes, and
 * `teardown`, which takes what a part must undo of its own before the patches come off.
 */
export interface Patch {
  scope: Scope;
  records: Set<Live>;
  replace: Replace;
  teardown: (undo: () => void) => void;
}

/** Whether `win` can still run what was registered in it: not a closed popout, nor the window of a removed frame. */
export function isOpen(win: object): boolean {
  const { closed, frameElement } = win as Shaped;
  if (closed) return false;
  // jsdom's window has no `closed`, and one whose frame was removed still names that frame.
  return !frameElement || (frameElement.contentWindow === win && reachable(frameElement));
}

/** Whether `target` is a media query list, a browser's or a test's: nothing else has a boolean `matches`. */
export const isMediaList = (target: object): target is { matches: boolean; media?: string } =>
  typeof (target as { matches?: unknown }).matches === 'boolean';

/** A subscription to a list of `scope`'s, which keeps the list alive while it is open. */
export const mediaRecord = (scope: Scope, query = ''): Live =>
  ({ kind: 'media', what: `matchMedia(${query})`, stack: stackHere(), held: () => isOpen(scope) });
