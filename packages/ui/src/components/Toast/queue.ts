import { UNSTABLE_ToastQueue } from 'react-aria-components';
import { flushSync } from 'react-dom';
import { createPart, isDev, LONGEST_TIMER_MS } from '@weasel-js/registry';
import type { Grade } from '../appearance';

/** A button a toast carries beside its text, for the one thing there is to do about it. */
export interface ToastAction {
  label: string;
  /** Runs as the button is pressed, which also dismisses the toast. */
  onPress: () => void;
}

/** Kit-owned payload rendered inside each toast. */
export interface ToastContent {
  title: string;
  description?: string;
  /** How serious it is; sets the accent color. */
  grade: Grade;
  action?: ToastAction;
}

/** Options for a single toast. */
export interface ToastOptions {
  description?: string;
  /** A button in the toast. The toast still goes after `ttlMs`, so one that must be answered sets it to `null`. */
  action?: ToastAction;
  /**
   * Auto-dismiss delay in ms. Default: the `toast.ttlMs` kit setting a mounted `ToastRegion` sees, else 8000. `null` — sticky until dismissed.
   * Must be > 0: NaN, 0 or a negative delay throws a `RangeError`. `Infinity`, or a delay past the
   * longest a browser timer holds (2^31 − 1 ms, about 24.8 days), is sticky.
   */
  ttlMs?: number | null;
  /** Stable identity: re-adding with the same id replaces the earlier toast. */
  id?: string;
}

export const DEFAULT_TTL_MS = 8000;

const toastTransitions = new WeakMap<Document, Set<ViewTransition>>();

function viewTransitionWrapUpdate(doc: Document | undefined, fn: () => void): void {
  if (!doc || typeof doc.startViewTransition !== 'function'
      || doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    fn();
    return;
  }
  const running = toastTransitions.get(doc);
  // Browsers without activeViewTransition cannot tell us about an app's transition.
  if (doc.activeViewTransition && !running?.has(doc.activeViewTransition)) {
    fn();
    return;
  }
  const own = running ?? new Set<ViewTransition>();
  toastTransitions.set(doc, own);
  const root = doc.documentElement;
  const cleanUp = (): void => {
    if (own.size !== 0) return;
    toastTransitions.delete(doc);
    root.classList.remove('wzl-toast-vt');
  };
  root.classList.add('wzl-toast-vt');
  let vt: ViewTransition;
  try {
    vt = doc.startViewTransition(() => flushSync(fn));
  } catch (error) {
    cleanUp();
    throw error;
  }
  own.add(vt);
  // Superseding a toast transition rejects ready even though its update still runs.
  vt.ready.catch(() => {});
  const settle = (): void => {
    own.delete(vt);
    cleanUp();
  };
  vt.finished.then(settle, settle);
}

// The wrapped RAC queue lives in a module-scoped WeakMap so the public
// class surface carries no RAC (UNSTABLE_) types — see the design spec's
// containment rule. `racQueueOf` below is the folder-internal accessor.
const RAC_QUEUES = new WeakMap<ToastQueue, UNSTABLE_ToastQueue<ToastContent>>();

interface Region {
  ttl: () => number | undefined;
  document: () => Document | undefined;
}

/** The regions mounted on a queue, in mount order. */
const regionsOf = createPart((_queue: ToastQueue): Region[] => []);
const warnedTwice = new WeakSet<ToastQueue>();
// A queue's record of the last bad `toast.ttlMs` warned of, so a value that keeps changing holds one entry, not one
// per value.
const ttlWarningOf = createPart((_queue: ToastQueue): { last?: number } => ({}));

/** What the latest region on `queue` reads for `toast.ttlMs`, or the constant where it reads nothing usable. */
function defaultTtl(queue: ToastQueue): number {
  const read = regionsOf(queue).at(-1)?.ttl();
  if (read === undefined) return DEFAULT_TTL_MS;
  if (read > 0) return read;
  const warned = ttlWarningOf(queue);
  if (isDev() && !Object.is(warned.last, read)) {
    warned.last = read;
    console.warn(`weasel: the toast.ttlMs kit setting is ${read}, but a toast's delay must be above 0; timing toasts by ${DEFAULT_TTL_MS} ms instead.`);
  }
  return DEFAULT_TTL_MS;
}

/**
 * Counts a mounted `ToastRegion` on `queue`, and has `queue` time a toast that
 * sets no `ttlMs` by `ttl` while it is the latest region mounted, falling back
 * to the constant where it answers `undefined`, until the returned release.
 * Folder-internal: `ToastRegion` feeds it the kit settings.
 */
export function holdRegion(queue: ToastQueue, ttl: Region['ttl'], document: Region['document']): () => void {
  const region = { ttl, document };
  const readers = regionsOf(queue);
  readers.push(region);
  if (readers.length > 1 && isDev() && !warnedTwice.has(queue)) {
    warnedTwice.add(queue);
    console.warn('weasel: a second <ToastRegion> is mounted on one toast queue, so every toast draws twice. Mount one region per queue, or give the other its own `createToastQueue()`.');
  }
  return () => {
    const at = readers.indexOf(region);
    if (at >= 0) readers.splice(at, 1);
  };
}

/**
 * Kit-owned toast queue. Create isolated instances with
 * `createToastQueue()` (tests, secondary roots); most apps use the
 * module-level `defaultToastQueue` via `toast()`.
 *
 * At most 5 toasts are visible at once; adding a 6th shows immediately
 * and hides the oldest (it returns when a slot frees, with its ttl
 * restarted).
 */
export class ToastQueue {
  private keysById = new Map<string, string>();

  constructor() {
    RAC_QUEUES.set(
      this,
      new UNSTABLE_ToastQueue<ToastContent>({
        maxVisibleToasts: 5,
        // With no region drawing the queue there is nothing to animate, and a transition would skip any other one.
        wrapUpdate: (fn) => viewTransitionWrapUpdate(regionsOf(this).at(-1)?.document(), fn),
      }),
    );
  }

  add(grade: Grade, title: string, options: ToastOptions = {}): void {
    const { description, action, id } = options;
    if (options.ttlMs != null && !(options.ttlMs > 0)) {
      throw new RangeError(`weasel: toast "${title}" has ttlMs ${options.ttlMs}, but it must be above 0. Pass null or Infinity for a toast that stays until dismissed.`);
    }
    const ttlMs = options.ttlMs === undefined ? defaultTtl(this) : options.ttlMs;
    const rac = RAC_QUEUES.get(this)!;
    if (id !== undefined) {
      const existing = this.keysById.get(id);
      if (existing !== undefined) rac.close(existing);
    }
    let key: string;
    const racOptions: { timeout?: number; onClose?: () => void } =
      ttlMs === null || !(ttlMs <= LONGEST_TIMER_MS) ? {} : { timeout: ttlMs };
    if (id !== undefined) {
      racOptions.onClose = () => {
        if (this.keysById.get(id) === key) this.keysById.delete(id);
      };
    }
    const queuedAction = action && consumeAction(action, () => rac.close(key));
    key = rac.add({ title, description, grade, action: queuedAction }, racOptions);
    if (id !== undefined) this.keysById.set(id, key);
  }

  /** Dismiss the toast previously added with this `id`. No-op if none is live. */
  dismiss(id: string): void {
    const key = this.keysById.get(id);
    if (key !== undefined) RAC_QUEUES.get(this)!.close(key);
  }

  /** Dismiss every queued toast. */
  clear(): void {
    RAC_QUEUES.get(this)!.clear();
    this.keysById.clear();
  }
}

function consumeAction(action: ToastAction, close: () => void): ToastAction {
  let consumed = false;
  return {
    label: action.label,
    onPress() {
      if (consumed) return;
      consumed = true;
      close();
      action.onPress();
    },
  };
}

/**
 * Creates an independent toast queue. Most apps use the module-level
 * `defaultToastQueue` that `toast()` writes to; make your own when a surface
 * needs its own stack, and pass it to `ToastRegion`.
 */
export function createToastQueue(): ToastQueue {
  return new ToastQueue();
}

/**
 * Folder-internal bridge to the wrapped RAC queue for `ToastRegion`.
 * Deliberately NOT exported from the Toast folder's `index.ts` — the
 * RAC toast surface is unstable and must not leak past this folder.
 */
export function racQueueOf(queue: ToastQueue): UNSTABLE_ToastQueue<ToastContent> {
  return RAC_QUEUES.get(queue)!;
}

/** Module-level default queue used by `toast()` and `<ToastRegion>`. */
export const defaultToastQueue = createToastQueue();

/** `toast`: callable for an info toast, with a method per grade. */
export type ToastFn = {
  (title: string, options?: ToastOptions): void;
  info(title: string, options?: ToastOptions): void;
  success(title: string, options?: ToastOptions): void;
  warn(title: string, options?: ToastOptions): void;
  danger(title: string, options?: ToastOptions): void;
};

function gradedAdd(grade: Grade) {
  return (title: string, options?: ToastOptions) => defaultToastQueue.add(grade, title, options);
}

/** Imperative convenience over `defaultToastQueue`. Bare `toast(...)` is `info`. */
export const toast: ToastFn = Object.assign(gradedAdd('info'), {
  info: gradedAdd('info'),
  success: gradedAdd('success'),
  warn: gradedAdd('warn'),
  danger: gradedAdd('danger'),
});
