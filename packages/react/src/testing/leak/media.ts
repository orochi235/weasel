import { mediaList } from '../mediaList';
import type { ListenerBook } from './listeners';
import { mediaRecord, type Live, type Patch, type Scope } from './records';

type Onchange = MediaQueryList['onchange'];
type Listener = Parameters<MediaQueryList['addListener']>[0];

/** The `onchange` handlers set in one window, each a subscription as a browser keeps it. */
function onchangeBook(scope: Scope, records: Set<Live>, teardown: Patch['teardown']) {
  const set = new WeakMap<object, Live>();
  const note = (list: { media?: string }, on: boolean): void => {
    const rec = set.get(list);
    if (on === (rec !== undefined)) return;
    if (rec) {
      set.delete(list);
      records.delete(rec);
      return;
    }
    const added = mediaRecord(scope, list.media);
    set.set(list, added);
    records.add(added);
  };
  /** Counts what is set through `owner`'s `onchange`: a list's own, or the accessor every list inherits. */
  return (owner: object): void => {
    const was = Object.getOwnPropertyDescriptor(owner, 'onchange');
    if (was && !was.configurable) return;
    let own = was?.value as Onchange | undefined;
    const read = was?.get ?? (() => own);
    const write = was?.set ?? ((next: Onchange) => { own = next; });
    Object.defineProperty(owner, 'onchange', {
      configurable: true,
      enumerable: was?.enumerable ?? true,
      get(this: MediaQueryList) { return read.call(this); },
      set(this: MediaQueryList, next: Onchange) {
        write.call(this, next);
        note(this, typeof read.call(this) === 'function');
      },
    });
    teardown(() => {
      if (!was) delete (owner as { onchange?: Onchange }).onchange;
      else Object.defineProperty(owner, 'onchange', 'value' in was ? { ...was, value: own } : was);
    });
  };
}

/**
 * Counts the subscriptions of every list the window's own `matchMedia` answers with, which stays the list the caller
 * gets. A list that is an `EventTarget`, a browser's or `mediaList`'s, is counted by its prototype's patched methods; one
 * a test stubs as a plain object, by its own.
 */
export function watchMedia({ scope, records, replace, teardown }: Patch, book: ListenerBook): void {
  const target = scope.EventTarget as typeof EventTarget;
  const real = scope.matchMedia as unknown;
  if (typeof real !== 'function') {
    replace(scope, 'matchMedia', (query: string) => mediaList(query, () => false, () => {}, target) as unknown as MediaQueryList);
    return;
  }
  const watchOnchange = onchangeBook(scope, records, teardown);
  const proto = (scope.MediaQueryList as typeof MediaQueryList | undefined)?.prototype;
  if (proto) {
    // The platform adds these without calling `addEventListener`, so nothing patched there would hear them.
    replace(proto, 'addListener', function (this: MediaQueryList, cb: Listener) {
      target.prototype.addEventListener.call(this, 'change', cb as EventListener);
    });
    replace(proto, 'removeListener', function (this: MediaQueryList, cb: Listener) {
      target.prototype.removeEventListener.call(this, 'change', cb as EventListener);
    });
    watchOnchange(proto);
  }
  const plain = new WeakSet<object>();
  const watchPlain = (list: MediaQueryList, query: string): void => {
    if (plain.has(list) || !Object.isExtensible(list)) return;
    plain.add(list);
    const recordOf = () => mediaRecord(scope, query);
    const { addEventListener: add, removeEventListener: remove, addListener, removeListener } = list;
    // One of a stub's methods can call another, and that is still one subscription.
    const through = (method: ((...args: never[]) => void) | undefined) =>
      (...args: unknown[]): void => book.uncounted(() => { if (method) Reflect.apply(method, list, args); });
    if (add) {
      replace(list, 'addEventListener', book.adding(through(add), through(remove), () => list, recordOf));
      replace(list, 'removeEventListener', book.removing(through(remove), () => list));
    }
    if (addListener) {
      const [legacyAdd, legacyRemove] = [addListener, removeListener].map((method) =>
        (_type: string, cb: unknown) => through(method)(cb));
      const adding = book.adding(legacyAdd, legacyRemove, () => list, recordOf);
      const removing = book.removing(legacyRemove, () => list);
      replace(list, 'addListener', (cb: Listener) => adding('change', cb as EventListener));
      replace(list, 'removeListener', (cb: Listener) => removing('change', cb as EventListener));
    }
    watchOnchange(list);
  };
  replace(scope, 'matchMedia', (query: string) => {
    const list = Reflect.apply(real, scope, [query]) as MediaQueryList;
    const isTarget = typeof (Object.getPrototypeOf(list ?? {}) as Partial<EventTarget> | null)?.dispatchEvent === 'function';
    if (typeof list === 'object' && list !== null && !isTarget) watchPlain(list, query);
    return list;
  });
}
