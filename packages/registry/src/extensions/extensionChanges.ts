import { createEmitter } from '../signals/emitter';
import type { Reflection } from './reflectable';

/** A registry's own listeners, so subscribing to it never shares a subscription a listener holds on its store or
 *  its parent; it hears the store and the parent only while it has listeners, and calls `beforeParent` before
 *  passing on a change of the parent. */
export function createExtensionChanges(
  store: Reflection<unknown>, parent: Reflection<unknown> | null, beforeParent: () => void, getVersion: () => number,
) {
  const changes = createEmitter();
  /** The version listeners last heard, so a change the store and the parent both announce reaches them once. */
  let heard = -1;
  const notify = (): void => {
    const version = getVersion();
    if (version === heard) return;
    heard = version;
    changes.emit();
  };
  let offUpstream: (() => void) | null = null;
  const subscribe = (listener: () => void): (() => void) => {
    if (changes.size === 0) {
      const offStore = store.subscribe(notify);
      const offParent = parent?.subscribe(() => { beforeParent(); notify(); });
      offUpstream = () => { offStore(); offParent?.(); };
    }
    const off = changes.subscribe(listener);
    return () => {
      off();
      if (changes.size > 0 || !offUpstream) return;
      offUpstream();
      offUpstream = null;
    };
  };
  return { notify, subscribe };
}
