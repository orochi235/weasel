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
import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useClaim, useStableByContent } from '@weasel-js/react';
import { createClaims, type Claim, type Claims } from '@weasel-js/registry';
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
  /** Set the selection by hand, until a canvas next publishes its own. Calling
   *  with the same content does not re-render the consumer tree. */
  publishSelection(ids: readonly NodeId[], kinds?: readonly (string | undefined)[]): void;
}

const SelectionContext = createContext<SelectionContextValue | null>(null);

/** One publisher's selection, with its content as a string: what tells two publishes apart. */
interface Published {
  readonly ids: readonly NodeId[];
  readonly kinds: readonly (string | undefined)[] | undefined;
  readonly content: string;
}

/** Copies the arrays: a caller that reuses its buffer for the next publish must not change this one under it. */
const publishedOf = (ids: readonly NodeId[], kinds: readonly (string | undefined)[] | undefined): Published =>
  ({ ids: [...ids], kinds: kinds && [...kinds], content: JSON.stringify([ids, kinds]) });

const sameContent = (a: Published, b: Published): boolean => a.content === b.content;

const NOTHING = publishedOf([], undefined);

/** A provider's slot: the claims its publishers hold, and the selection a `publishSelection` call set by hand. */
interface SelectionSlot {
  readonly claims: Claims<Published>;
  publishByHand: SelectionContextValue['publishSelection'];
  /** Gives up the selection set by hand, which a publisher's own write since has replaced. So it is never what a
   *  publisher leaving uncovers. */
  dropByHand(): void;
  /** What the slot shows: the same object until its content changes. */
  shown(): Published;
}

function createSelectionSlot(): SelectionSlot {
  const claims = createClaims<Published>();
  let byHand: Claim<Published> | null = null;
  let shown = NOTHING;
  return {
    claims,
    publishByHand(ids, kinds) {
      const next = publishedOf(ids, kinds);
      const was = byHand;
      byHand = claims.claim(next);
      was?.release();
    },
    dropByHand() {
      byHand?.release();
      byHand = null;
    },
    shown() {
      const now = claims.current() ?? NOTHING;
      if (!sameContent(now, shown)) shown = now;
      return shown;
    },
  };
}

/** The slot of the provider in scope. Apart from {@link SelectionContext}, whose value changes with every publish, so
 *  publishing does not re-render the other publishers. */
const SelectionSlotContext = createContext<SelectionSlot | null>(null);

/**
 * Wrap the part of the React tree that should share a selection context.
 * Usually placed at the demo / app root, alongside `<ActionsProvider>`.
 */
export function SelectionContextProvider({ children }: { children: ReactNode }): ReactNode {
  return <SelectionScope isolate>{children}</SelectionScope>;
}

/** Hands down the selection context in scope, or one of its own under `isolate` and where none is in scope. Its tree
 *  is the same element either way, so switching never remounts `children`. */
export function SelectionScope({ children, isolate = false }: { children: ReactNode; isolate?: boolean }): ReactNode {
  const outer = useContext(SelectionContext);
  const outerSlot = useContext(SelectionSlotContext);
  const [slot] = useState(createSelectionSlot);
  const { ids, kinds } = useSyncExternalStore(slot.claims.subscribe, slot.shown, slot.shown);
  const value = useMemo<SelectionContextValue>(
    () => ({ selection: ids, ...(kinds !== undefined ? { kinds } : {}), publishSelection: slot.publishByHand }),
    [ids, kinds, slot],
  );
  const joins = outer !== null && !isolate;
  return (
    <SelectionSlotContext.Provider value={joins ? outerSlot : slot}>
      <SelectionContext.Provider value={joins ? outer : value}>{children}</SelectionContext.Provider>
    </SelectionSlotContext.Provider>
  );
}

/**
 * The current selection-context value, or `null` when no
 * `<SelectionContextProvider>` is in scope.
 */
export function useSelectionContext(): SelectionContextValue | null {
  return useContext(SelectionContext);
}

/** Hands down the selection context in scope, or one of its own where none is. */
export function SelectionContextProviderIfRoot({ children }: { children: ReactNode }): ReactNode {
  return <SelectionScope>{children}</SelectionScope>;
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
  const slot = useContext(SelectionSlotContext);
  const mine = useStableByContent(publishedOf(ids, kinds), sameContent);
  useClaim(slot?.claims ?? null, mine, { raise: true });
  // After the claim, so what was set by hand is already covered when it goes.
  const published = useRef<{ slot: typeof slot; mine: typeof mine } | null>(null);
  useLayoutEffect(() => {
    if (published.current?.slot === slot && published.current.mine === mine) return;
    published.current = { slot, mine };
    slot?.dropByHand();
  }, [slot, mine]);
}
