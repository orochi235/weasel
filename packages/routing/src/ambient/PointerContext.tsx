/**
 * PointerContext — the world-space position of the canvas pointer, and the
 * view it is over, refreshed on every `pointermove` and cleared on
 * `pointerleave`.
 *
 * It is an external store rather than React state, so a consumer that only
 * reads on demand (paste at the pointer) does not re-render on every move.
 * Readers that need to follow it subscribe, or use `usePointerPosition()`.
 *
 * `<SceneCanvas>` publishes automatically, and defers to a provider already in
 * scope, so several surfaces under one provider share one pointer.
 */
import { createEmitter } from '@weasel-js/registry';
import {
  createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode,
} from 'react';
import type { WorldPoint } from '../interactions/actions/invoker';

/** The pointer's position in the space `clientToWorld` maps into, and the
 *  view it is over — a view id, or `null` for a surface's own camera. `null`
 *  as a whole when the pointer is over no publishing surface. Readonly: a read
 *  is the store's own snapshot, so a change goes through `set` with a new value. */
export type PointerWorldPos = { readonly world: Readonly<WorldPoint>; readonly viewId: string | null } | null;

/** A pointer store: the latest position, a way to publish one, and change notification. */
export interface PointerContextValue {
  /** The latest position: the store's own snapshot, the same object until the next change. */
  get(): PointerWorldPos;
  /** Publish a position, held as a copy. Subscribers hear only a changed value. */
  set(next: PointerWorldPos, deferNotification?: boolean): void;
  /** Follow publisher changes that the DOM does not report before serving a snapshot. */
  checkOnRead?(check: () => void): void;
  /** Called after every change; returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** Bumps on every change. */
  getVersion(): number;
  /** `get()` as a stable thunk. */
  readonly getDropPoint: () => PointerWorldPos;
}

function samePos(a: PointerWorldPos, b: PointerWorldPos): boolean {
  if (a === null || b === null) return a === b;
  return a.world.x === b.world.x && a.world.y === b.world.y && a.viewId === b.viewId;
}

/** A pointer store with no provider around it. */
export function createPointerStore(): PointerContextValue {
  let current: PointerWorldPos = null;
  let version = 0;
  const changed = createEmitter();
  let check: (() => void) | undefined;
  let pending = false;
  const emit = () => {
    pending = false;
    changed.emit();
  };
  const get = (): PointerWorldPos => {
    check?.();
    return current;
  };
  return {
    get,
    checkOnRead: (read) => { check = read; },
    set(next, deferNotification) {
      if (samePos(current, next)) return;
      // A copy: a publisher that moves its own object in place still differs from what was held.
      current = next && { ...next, world: { ...next.world } };
      version++;
      if (!deferNotification) emit();
      else if (!pending) {
        pending = true;
        queueMicrotask(() => { if (pending) emit(); });
      }
    },
    subscribe: changed.subscribe,
    getVersion: () => { check?.(); return version; },
    getDropPoint: get,
  };
}

const PointerContext = createContext<PointerContextValue | null>(null);

/** Leaves each descendant canvas free to establish its own pointer store. */
export function PointerBoundary({ children }: { children: ReactNode }): ReactNode {
  return <PointerContext.Provider value={null}>{children}</PointerContext.Provider>;
}

/**
 * Wrap the part of the React tree that should share one pointer.
 * `<SceneCanvas>` mounts one when none is in scope, so mount it yourself only
 * when two surfaces should share a pointer. Pass `store` to publish into one
 * you hold elsewhere (`createPointerStore()`).
 */
export function PointerContextProvider(
  { children, store }: { children: ReactNode; store?: PointerContextValue },
): ReactNode {
  const [own] = useState(createPointerStore);
  return <PointerContext.Provider value={store ?? own}>{children}</PointerContext.Provider>;
}

/** Hands down the pointer store in scope, or one of its own under `isolate` and where none is in scope. Its tree is the
 *  same element either way, so switching never remounts `children`. */
export function PointerScope({ children, isolate = false }: { children: ReactNode; isolate?: boolean }): ReactNode {
  const outer = useContext(PointerContext);
  const [own] = useState(createPointerStore);
  return <PointerContext.Provider value={outer && !isolate ? outer : own}>{children}</PointerContext.Provider>;
}

/** The surrounding pointer store, or `null` when no provider is
 *  in scope. */
export function usePointerContext(): PointerContextValue | null {
  return useContext(PointerContext);
}

const noSubscribe = (): (() => void) => () => {};
const noPointer = (): PointerWorldPos => null;

/** The pointer, re-rendering the caller whenever it changes.
 *  `null` outside a provider. */
export function usePointerPosition(): PointerWorldPos {
  const store = usePointerContext();
  const { subscribe, get } = useMemo(() => store ? {
    subscribe: (listener: () => void) => store.subscribe(listener),
    get: () => store.get(),
  } : { subscribe: noSubscribe, get: noPointer }, [store]);
  return useSyncExternalStore(subscribe, get, get);
}
