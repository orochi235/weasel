import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { openPointerSession, startCarry, swallowNextClick, type Carry, type CarryPayload, type Tool } from '@weasel-js/routing';
import { useKitSetting } from '@weasel-js/react';
import { DragGhost } from '../DragGhost';
import { isPrimaryPress, pastDragThreshold } from '@weasel-js/gestures';

interface GhostState {
  node: ReactNode;
  from: Element;
  at: { left: number; top: number };
}

const NO_GHOSTS: ReadonlyMap<number, GhostState> = new Map();

/** What a palette needs to make its buttons carry sources. */
export interface ToolCarry {
  /** Starts a carry of `tool` from a press on its button, when `carryTool`, asked now, gives it a payload. */
  press(tool: Tool, e: PointerEvent<HTMLButtonElement>): void;
  /** The ghosts following their pointers, one for each carry with one past its slop. */
  ghost: ReactNode;
}

/** The carry behind `ToolPalette`'s `carryTool` and `carryGhost`. */
export function useToolCarry(
  carryTool: ((tool: Tool) => CarryPayload | null) | undefined,
  carryGhost: ((tool: Tool) => ReactNode) | undefined,
): ToolCarry {
  // By pointer, so two fingers carrying at once each move their own ghost.
  const [ghosts, setGhosts] = useState<ReadonlyMap<number, GhostState>>(NO_GHOSTS);
  const ghostOf = (pointerId: number, next: (was: GhostState | undefined) => GhostState | undefined) => setGhosts((all) => {
    const was = all.get(pointerId);
    const now = next(was);
    if (now === was) return all;
    const copy = new Map(all);
    if (now) copy.set(pointerId, now);
    else copy.delete(pointerId);
    return copy;
  });
  const dragPx = useKitSetting('gestures.dragPx');
  // A carry outliving the palette would still drop its tool, so unmounting cancels every one still open.
  const live = useRef(new Set<Carry>());
  useEffect(() => {
    const open = live.current;
    return () => { for (const carry of [...open]) carry.cancel(); };
  }, []);
  const press = (tool: Tool, e: PointerEvent<HTMLButtonElement>) => {
    const payload = isPrimaryPress(e) ? carryTool?.(tool) ?? null : null;
    if (payload === null) return;
    const origin = { clientX: e.clientX, clientY: e.clientY };
    const from = e.currentTarget;
    const id = e.pointerId;
    const view = from.ownerDocument.defaultView ?? window;
    let moved = false;
    const carry: Carry = startCarry(from, e, payload, {
      onMove: (m) => {
        moved ||= pastDragThreshold(origin, m, dragPx);
        if (!moved || !carryGhost) return;
        const at = { left: m.clientX, top: m.clientY };
        ghostOf(id, (g) => (g ? { ...g, at } : { node: carryGhost(tool), from, at }));
      },
      onEnd: ({ event }) => {
        live.current.delete(carry);
        moved ||= pastDragThreshold(origin, event, dragPx);
        ghostOf(id, () => undefined);
        // The release's click would pick whatever button it lands on (a lone tool, or a stack that opens its menu).
        if (moved) swallowNextClick(view);
      },
      onCancel: (reason) => {
        live.current.delete(carry);
        ghostOf(id, () => undefined);
        // Escape backs out of the press with the pointer still down: its release must pick nothing either.
        if (reason === 'escape') openPointerSession(from, e, { onEnd: () => swallowNextClick(view) }, { capture: false, escape: false });
      },
    }, { slop: dragPx });
    live.current.add(carry);
  };
  return {
    press,
    ghost: [...ghosts].map(([id, g]) => <DragGhost key={id} at={g.at} from={g.from} centered bare>{g.node}</DragGhost>),
  };
}
