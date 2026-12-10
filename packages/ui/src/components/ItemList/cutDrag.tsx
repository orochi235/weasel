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
import { useLayoutEffect, useMemo, useRef, type ReactElement, type RefObject } from 'react';
import { inlineDirection } from '../../useRovingTabIndex';
import { startCutDrag, type CutDrag, type CutDragHost } from './cutDragSession';

export type { CutPreview } from './cutDragSession';

/** The attribute naming a cut bar's slot in the list's `cuts`. */
export const CUT_SLOT_ATTR = 'data-cut-slot';

/** The id of the drag action that moves a cut. */
export const CUT_MOVE_ACTION = 'list.cut.move';

export interface CutDraggerProps extends CutDragHost {
  rootRef: RefObject<HTMLElement | null>;
}

const CHANNELS = { pointer: true, wheel: false, pinch: false, contextMenu: false, ingest: false, carry: false } as const;
const NO_ENTRIES = new Map();

/** The slot of the cut bar in `surface` at client point `at`, or `null`. A list in a shadow root is hit-tested there,
 *  since its document sees only the shadow host. */
export function slotAt(surface: Element, at: { x: number; y: number } | undefined): number | null {
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return null;
  const root = surface.getRootNode() as Partial<DocumentOrShadowRoot>;
  // jsdom has no elementFromPoint; `enabled` must not throw where it is missing.
  const hit = typeof root.elementFromPoint === 'function' ? root.elementFromPoint(at.x, at.y)?.closest(`[${CUT_SLOT_ATTR}]`) : null;
  // Only a bar of this list's own: a list nested in one of its rows or heads has cuts of its own.
  if (!hit || hit.parentElement !== surface) return null;
  const slot = Number(hit.getAttribute(CUT_SLOT_ATTR));
  return Number.isInteger(slot) ? slot : null;
}

function Dispatch(props: CutDraggerProps): null {
  const latest = useLatest(props);
  const registry = useActionsRegistry();
  const active = useRef<CutDrag | null>(null);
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
          const surface = latest.current.rootRef.current;
          if (slot === null || !surface) return {};
          const drag = startCutDrag(() => latest.current, slot, surface.ownerDocument.defaultView ?? window, inlineDirection(surface));
          active.current = drag;
          return {
            kind: CUT_MOVE_ACTION,
            onMove: (move) => { drag.follow(move.world); },
            onEnd: (end, how) => {
              if (how === 'commit') drag.follow(end.world);
              drag.end(how);
            },
          };
        },
      },
    };
  }, [latest]);
  // The owner's cuts or the list's hold may change mid-drag; the drag reads them again after each render.
  useLayoutEffect(() => {
    const drag = active.current;
    if (!drag) return;
    if (drag.over) active.current = null;
    else drag.sync();
  });
  useAction(action);
  useGestureDispatcher({
    canvasRef: props.rootRef,
    actions: registry!,
    entriesById: NO_ENTRIES,
    keyboard: false,
    hears: 'own',
    presses: 'resolved',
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
