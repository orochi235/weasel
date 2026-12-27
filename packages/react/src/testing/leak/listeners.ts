import { onAbort } from '../onAbort';
import { isMediaList, mediaRecord, nameOf, onTarget, stackHere, type Live, type Patch } from './records';

type Add = EventTarget['addEventListener'];
type Remove = EventTarget['removeEventListener'];
/** What a registration is made on, given the call's receiver. */
type TargetOf = (receiver: EventTarget | undefined) => EventTarget;
/** The record a new listener of `type` on `target` is counted as. */
type RecordOf = (target: EventTarget, type: string) => Live;

interface Entry {
  rec: Live;
  type: string;
  cb: EventListenerOrEventListenerObject;
  capture: boolean;
  signal: AbortSignal | undefined;
  /** Takes off everything the probe itself added for this entry: its once helper and its abort handler. */
  off: () => void;
  ref?: WeakRef<Entry>;
}

const captureOf = (o?: boolean | EventListenerOptions): boolean => (typeof o === 'boolean' ? o : !!o?.capture);

/** The listeners standing in one window, and the wrapped methods that keep them. */
export interface ListenerBook {
  /** `add`, counting what it adds as a browser keeps it: by type, callback, and capture, with `once` and `signal`. */
  adding(add: Add, remove: Remove, targetOf: TargetOf, recordOf: RecordOf): Add;
  /** `remove`, dropping what it takes off. */
  removing(remove: Remove, targetOf: TargetOf): Remove;
  /** Runs `fn` with the listeners it adds or removes left uncounted. */
  uncounted(fn: () => void): void;
  /** Takes the book's own helpers off every listener standing. */
  close(): void;
}

function createListenerBook(records: Set<Live>): ListenerBook {
  // By target, held weakly: a story's elements come and go by the thousand, and none of them is the probe's to keep.
  const byTarget = new WeakMap<EventTarget, Entry[]>();
  // Every entry still standing, for `close` to take its helpers off. Weakly: an entry's closures hold its target.
  const standing = new Set<WeakRef<Entry>>();
  let pruneAt = 1024;
  // While set, the probe is registering its own helpers, which an outer probe may count but this one does not.
  let quiet = false;
  const uncounted = (fn: () => void): void => {
    const was = quiet;
    quiet = true;
    try {
      fn();
    } finally {
      quiet = was;
    }
  };
  const drop = (target: EventTarget, e: Entry): void => {
    const list = byTarget.get(target);
    const at = list?.indexOf(e) ?? -1;
    if (at >= 0) list!.splice(at, 1);
    records.delete(e.rec);
    if (e.ref) standing.delete(e.ref);
    e.off();
  };
  const keep = (target: EventTarget, entry: Entry): void => {
    const list = byTarget.get(target) ?? [];
    byTarget.set(target, list);
    list.push(entry);
    records.add(entry.rec);
    entry.ref = new WeakRef(entry);
    standing.add(entry.ref);
    if (standing.size < pruneAt) return;
    for (const ref of standing) if (!ref.deref()) standing.delete(ref);
    pruneAt = Math.max(1024, standing.size * 2);
  };
  const find = (target: EventTarget, type: string, cb: EventListenerOrEventListenerObject, capture: boolean) => {
    const entry = byTarget.get(target)?.find((e) => e.type === type && e.cb === cb && e.capture === capture);
    // The platform took its listener off before the `abort` event, whose listeners can be running now.
    if (!entry?.signal?.aborted) return entry;
    drop(target, entry);
    return undefined;
  };
  return {
    uncounted,
    adding: (add, remove, targetOf, recordOf) =>
      function (this: EventTarget | undefined, type, cb, options) {
        const target = targetOf(this);
        const { once, signal } = typeof options === 'object' ? options : {};
        const capture = captureOf(options);
        // An aborted signal adds nothing, and a listener already added is not added again.
        if (quiet || !cb || signal?.aborted || find(target, type, cb, capture)) {
          add.call(target, type, cb, options);
          return;
        }
        const offs: (() => void)[] = [];
        const entry: Entry = {
          rec: recordOf(target, type),
          type, cb, capture, signal,
          off: () => {
            while (offs.length) offs.pop()!();
          },
        };
        // Ahead of the listener, so one that stops the event's propagation still lets this see it fire.
        if (once) {
          const helper = () => drop(target, entry);
          uncounted(() => add.call(target, type, helper, { once: true, capture }));
          offs.push(() => uncounted(() => remove.call(target, type, helper, capture)));
        }
        add.call(target, type, cb, options);
        keep(target, entry);
        if (signal) {
          let unhear = (): void => {};
          uncounted(() => { unhear = onAbort(signal, () => drop(target, entry)); });
          offs.push(() => uncounted(unhear));
        }
      },
    removing: (remove, targetOf) =>
      function (this: EventTarget | undefined, type, cb, options) {
        const target = targetOf(this);
        remove.call(target, type, cb, options);
        if (quiet || !cb) return;
        const entry = find(target, type, cb, captureOf(options));
        if (entry) drop(target, entry);
      },
    close() {
      for (const ref of standing) ref.deref()?.off();
      standing.clear();
    },
  };
}

export function watchListeners({ scope, records, replace, teardown }: Patch): ListenerBook {
  const book = createListenerBook(records);
  const recordOf: RecordOf = (target, type) =>
    type === 'change' && isMediaList(target)
      ? mediaRecord(scope, target.media)
      : onTarget({ kind: 'listener', what: `${nameOf(target)} ${type}`, stack: stackHere() }, target);
  // The receiver for the prototype's methods, the global window for an unbound call or for the global scope's own bound
  // copies, which ignore their receiver.
  const globalTarget = (scope.window ?? scope) as unknown as EventTarget;
  const receiverOr: TargetOf = (receiver) => receiver ?? globalTarget;
  const boundTo: TargetOf = () => globalTarget;
  const proto = (scope.EventTarget as typeof EventTarget).prototype;
  replace(proto, 'addEventListener', book.adding(proto.addEventListener, proto.removeEventListener, receiverOr, recordOf));
  replace(proto, 'removeEventListener', book.removing(proto.removeEventListener, receiverOr));
  // jsdom test environments copy the window's methods onto the global scope, bound, where the prototype's patch misses them.
  const own = (key: string) => Object.prototype.hasOwnProperty.call(scope, key) && typeof scope[key] === 'function';
  if (own('addEventListener') && own('removeEventListener')) {
    const add = scope.addEventListener.bind(scope);
    const remove = scope.removeEventListener.bind(scope);
    replace(scope, 'addEventListener', book.adding(add as Add, remove as Remove, boundTo, recordOf));
    replace(scope, 'removeEventListener', book.removing(remove as Remove, boundTo));
  }
  teardown(book.close);
  return book;
}
