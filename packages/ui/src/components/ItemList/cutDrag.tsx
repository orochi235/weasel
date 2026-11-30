/**
 * Dragging a list's cuts: the ongoing action `list.cut.move`, on a pointer-only dispatcher of the list's own. A
 * press on a cut's bar starts it; the bar follows the pointer gap to gap, held to its range, and the release reports
 * the cuts once, so one drag is one undo step. Escape, or a lost pointer, puts the cut back. A row running a drag of
 * its own (a reorder) takes its press first, as the gesture system settles any nested drag.
 */
import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import { ActionsProvider, ActiveToolContextProvider, DepRegistryProvider, useAction, useActionsRegistry, useGestureDispatcher } from '@weasel-js/routing/react';
import { ANY_MODS } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { gapAt, withCutMoved, type CutRules, type RowSpan } from '@weasel-js/ui-logic';
import { useMemo, type ReactElement, type RefObject } from 'react';

/** The attribute naming a cut bar's slot in the list's `cuts`. */
export const CUT_SLOT_ATTR = 'data-cut-slot';

/** The id of the drag action that moves a cut. */
export const CUT_MOVE_ACTION = 'list.cut.move';

/** A cut drag in progress: the cuts as it would leave them, and the slot of the one it moves. */
export interface CutPreview {
  cuts: readonly string[];
  slot: number;
}

export interface CutDraggerProps {
  rootRef: RefObject<HTMLElement | null>;
  ids: readonly string[];
  cuts: readonly string[];
  rules: CutRules;
  axis: 'x' | 'y';
  /** Whether a cut may move now: the list is not held. */
  movable: boolean;
  /** Each row's extent along the axis, in client pixels, in list order. */
  spans(): RowSpan[];
  /** The cuts as a drag would leave them, and the slot it moves, each move; `null` when it ends. */
  onPreview(preview: CutPreview | null): void;
  onCutsChange(cuts: string[]): void;
}

const CHANNELS = { pointer: true, wheel: false, pinch: false, contextMenu: false, ingest: false, carry: false } as const;
const NO_ENTRIES = new Map();

function slotAt(surface: Element, at: { x: number; y: number } | undefined): number | null {
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return null;
  const doc = surface.ownerDocument;
  // jsdom has no elementFromPoint; `enabled` must not throw where it is missing.
  const hit = typeof doc.elementFromPoint === 'function' ? doc.elementFromPoint(at.x, at.y)?.closest(`[${CUT_SLOT_ATTR}]`) : null;
  if (!hit || !surface.contains(hit)) return null;
  const slot = Number(hit.getAttribute(CUT_SLOT_ATTR));
  return Number.isInteger(slot) ? slot : null;
}

function Dispatch(props: CutDraggerProps): null {
  const latest = useLatest(props);
  const registry = useActionsRegistry();
  const action = useMemo((): Action => {
    const pressed = (at: { x: number; y: number } | undefined): number | null => {
      const p = latest.current;
      const surface = p.rootRef.current;
      if (!surface || !p.movable) return null;
      const slot = slotAt(surface, at);
      return slot !== null && p.cuts[slot] !== undefined ? slot : null;
    };
    return {
      id: CUT_MOVE_ACTION,
      label: 'Move cut',
      defaultBinding: { kind: 'drag', mods: ANY_MODS },
      enabled: (_deps, at) => (pressed(at) !== null ? true : ActionDisabledReason.NotApplicable),
      invoker: {
        timing: 'ongoing',
        start(ctx) {
          const slot = pressed(ctx.drag?.start ?? ctx.world);
          if (slot === null) return {};
          const { ids, cuts, rules } = latest.current;
          const cut = cuts[slot]!;
          let now: readonly string[] = cuts;
          const along = (pt: { x: number; y: number }): number => (latest.current.axis === 'x' ? pt.x : pt.y);
          const follow = (pt: { x: number; y: number }): void => {
            if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
            const next = withCutMoved(ids, cuts, cut, gapAt(latest.current.spans(), along(pt)), rules);
            if (next === now) return;
            now = next;
            latest.current.onPreview({ cuts: next, slot });
          };
          let over = false;
          const finish = (how: 'commit' | 'cancel'): void => {
            if (over) return;
            over = true;
            window.removeEventListener('keydown', onKey, true);
            latest.current.onPreview(null);
            if (how === 'commit' && now !== cuts) latest.current.onCutsChange([...now]);
          };
          // The dispatcher hears no keys here, so the drag takes its own Escape.
          const onKey = (event: KeyboardEvent): void => {
            if (event.key !== 'Escape' || event.isComposing) return;
            event.preventDefault();
            event.stopPropagation();
            finish('cancel');
          };
          window.addEventListener('keydown', onKey, true);
          latest.current.onPreview({ cuts, slot });
          return {
            kind: CUT_MOVE_ACTION,
            onMove: (move) => { if (!over) follow(move.world); },
            onEnd: (end, how) => {
              if (!over && how === 'commit') follow(end.world);
              finish(how);
            },
          };
        },
      },
    };
  }, [latest]);
  useAction(action);
  useGestureDispatcher({
    canvasRef: props.rootRef,
    actions: registry!,
    entriesById: NO_ENTRIES,
    keyboard: false,
    hears: 'own',
    channels: CHANNELS,
  });
  return null;
}

/** Mounts the list's cut drag on its container. Renders nothing. */
export function CutDragger(props: CutDraggerProps): ReactElement {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Dispatch {...props} />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}
