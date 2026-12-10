/**
 * SelectionContext — an ambient context that publishes "what's currently
 * selected" so non-canvas UI (command palette, status bar) can read it without
 * threading a selection prop through the tree.
 *
 * **Single slot:** the context holds one selection array. Whichever publisher
 * calls `publishSelection` most recently owns it, so a multi-canvas page gets
 * last-writer-wins, and when that publisher unmounts the slot falls back to the
 * live publisher that published before it. `<SceneCanvas>` publishes automatically.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import type { NodeId } from '../vocabulary';

/** The ambient selection store a canvas publishes into and non-canvas UI reads. */
export interface SelectionContextValue {
  /** The most-recently-published selection. Empty array when no canvas
   *  has published or when the active canvas's selection is empty. */
  readonly selection: readonly NodeId[];
  /** Optional per-id kind label, parallel to `selection` (e.g. `'rectangle'`,
   *  `'path'`, `'group'`). Sparse entries (`undefined`) are allowed; treat it
   *  as best-effort. */
  readonly kinds?: readonly (string | undefined)[];
  /** Publish the calling canvas's selection. Calling with the same content
   *  does not re-render the consumer tree. */
  publishSelection(ids: readonly NodeId[], kinds?: readonly (string | undefined)[]): void;
}

const SelectionContext = createContext<SelectionContextValue | null>(null);

/** What a publisher last published into a slot, and when, by the slot's count of publishes. */
interface Held { ids: readonly NodeId[]; kinds: readonly (string | undefined)[] | undefined; serialized: string; seq: number }

/** A slot's last published content, the publisher that wrote it (none for an imperative call), and what each
 *  live publisher into it holds, keyed by its `publishSelection`. */
const slotOf = createPart((_publish: SelectionContextValue['publishSelection']) =>
  ({ last: '', seq: 0, writer: undefined as object | undefined, held: new Map<object, Held>() }));

/**
 * Wrap the part of the React tree that should share a selection context.
 * Usually placed at the demo / app root, alongside `<ActionsProvider>`.
 */
export function SelectionContextProvider({ children }: { children: ReactNode }): ReactNode {
  const [state, setState] = useState<{
    selection: readonly NodeId[];
    kinds: readonly (string | undefined)[] | undefined;
  }>({ selection: [], kinds: undefined });
  const publishSelection = useCallback(function publishSelection(
    ids: readonly NodeId[],
    kinds?: readonly (string | undefined)[],
  ): void {
    const slot = slotOf(publishSelection);
    slot.writer = undefined;
    const next = JSON.stringify([ids, kinds]);
    if (next === slot.last) return;
    slot.last = next;
    setState({ selection: ids, kinds });
  }, []);

  const value = useMemo<SelectionContextValue>(
    () => ({
      selection: state.selection,
      ...(state.kinds !== undefined ? { kinds: state.kinds } : {}),
      publishSelection,
    }),
    [state, publishSelection],
  );

  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

/**
 * The current selection-context value, or `null` when no
 * `<SelectionContextProvider>` is in scope.
 */
export function useSelectionContext(): SelectionContextValue | null {
  return useContext(SelectionContext);
}

/**
 * Mounts a `<SelectionContextProvider>` only when no parent provider is in
 * scope; otherwise renders children unwrapped.
 */
export function SelectionContextProviderIfRoot({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  const parent = useContext(SelectionContext);
  if (parent !== null) return <>{children}</>;
  return <SelectionContextProvider>{children}</SelectionContextProvider>;
}

/**
 * Publishes `ids` into the surrounding `<SelectionContextProvider>` whenever
 * their content changes. On unmount, when this publisher made the slot's last
 * write, the slot goes to the live publisher that published most
 * recently, or is cleared when none is left. No-op when there's no provider in scope.
 */
export function usePublishSelection(
  ids: readonly NodeId[],
  kinds?: readonly (string | undefined)[],
): void {
  const ctx = useContext(SelectionContext);
  // Track latest values via refs so the effect's deps array can use a stable
  // serialization — avoids re-firing on identity-only changes.
  const idsRef = useLatest(ids);
  const kindsRef = useLatest(kinds);
  const serialized = JSON.stringify([ids, kinds]);
  // Depend on `publishSelection` rather than `ctx`: the provider mints a new
  // context value on every publish, so keying on `ctx` refires this effect for
  // every publisher whenever any one of them publishes.
  const publish = ctx?.publishSelection;
  const [token] = useState(() => ({}));
  useEffect(() => {
    if (!publish) return;
    const slot = slotOf(publish);
    slot.held.set(token, { ids: idsRef.current, kinds: kindsRef.current, serialized, seq: ++slot.seq });
    publish(idsRef.current, kindsRef.current);
    slot.writer = token;
  }, [publish, serialized, idsRef, kindsRef, token]);
  useEffect(() => {
    if (!publish) return;
    return () => {
      const slot = slotOf(publish);
      const mine = slot.held.get(token);
      slot.held.delete(token);
      if (!mine || slot.writer !== token) return;
      let heir: [object, Held] | undefined;
      for (const entry of slot.held) if (!heir || entry[1].seq > heir[1].seq) heir = entry;
      if (!heir) { publish([]); return; }
      publish(heir[1].ids, heir[1].kinds);
      slot.writer = heir[0];
    };
  }, [publish, token]);
}
