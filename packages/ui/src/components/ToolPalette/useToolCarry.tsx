import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { startCarry, swallowNextClick, type Carry, type CarryPayload, type Tool } from '@weasel-js/routing';
import { useKitSetting } from '@weasel-js/react';
import { DragGhost } from '../DragGhost';
import { isPrimaryPress, pastDragThreshold } from '@weasel-js/gestures';

interface GhostState {
  node: ReactNode;
  from: Element;
  at: { left: number; top: number };
}

/** What a palette needs to make its buttons carry sources. */
export interface ToolCarry {
  /** Starts a carry of `tool` from a press on its button, when `carryTool` gives it a payload. */
  press(tool: Tool, e: PointerEvent<HTMLButtonElement>): void;
  /** The ghost following the pointer, while a carry with one is past its slop. */
  ghost: ReactNode;
}

/** The carry behind `ToolPalette`'s `carryTool` and `carryGhost`. */
export function useToolCarry(
  carryTool: ((tool: Tool) => CarryPayload | null) | undefined,
  carryGhost: ((tool: Tool) => ReactNode) | undefined,
): ToolCarry {
  const [ghost, setGhost] = useState<GhostState | null>(null);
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
    let moved = false;
    const carry: Carry = startCarry(from, e, payload, {
      onMove: (m) => {
        moved ||= pastDragThreshold(origin, m, dragPx);
        if (!moved || !carryGhost) return;
        const at = { left: m.clientX, top: m.clientY };
        setGhost((g) => (g ? { ...g, at } : { node: carryGhost(tool), from, at }));
      },
      onEnd: ({ event }) => {
        live.current.delete(carry);
        moved ||= pastDragThreshold(origin, event, dragPx);
        setGhost(null);
        // The release's click would pick whatever button it lands on (a lone tool, or a stack that opens its menu).
        if (moved) swallowNextClick(from.ownerDocument.defaultView ?? window);
      },
      onCancel: () => {
        live.current.delete(carry);
        setGhost(null);
      },
    }, { slop: dragPx });
    live.current.add(carry);
  };
  return {
    press,
    ghost: ghost && <DragGhost at={ghost.at} from={ghost.from} centered bare>{ghost.node}</DragGhost>,
  };
}
