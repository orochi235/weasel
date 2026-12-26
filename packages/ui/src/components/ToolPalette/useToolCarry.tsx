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

/** A pointer session a press opened, still open: the carry, or the one swallowing the release of a carry backed out
 *  of with the pointer still down. */
interface OpenSession {
  /** The tool the press was on. */
  tool: string;
  /** Ends it now. */
  cancel(): void;
  /** Backs a carry out as though the tool were gone, its release picking nothing; absent once it is only a
   *  swallower. */
  withdraw?(): void;
}

/** What a palette needs to make its buttons carry sources. */
export interface ToolCarry {
  /** Starts a carry of `tool` from a press on its button, when `carryTool`, asked now, gives it a payload. */
  press(tool: Tool, e: PointerEvent<HTMLButtonElement>): void;
  /** The ghosts following their pointers, one for each carry with one past its slop. */
  ghost: ReactNode;
  /** Cancels every carry whose tool `offers` turns down, as Escape would: nothing drops, and the release picks
   *  nothing. Call it after each render with the tools the palette still offers. */
  withdraw(offers: (tool: string) => boolean): void;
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
  // Every session a press opened and its owner may still have. Unmounting cancels them all: a carry outliving the
  // palette would still drop its tool, and a swallower would keep its listeners until some later pointer event.
  const open = useRef(new Set<OpenSession>());
  useEffect(() => {
    const all = open.current;
    return () => { for (const entry of [...all]) entry.cancel(); };
  }, []);
  /** Swallows the click of the release still to come, for a carry backed out of with the pointer down. */
  const swallowRelease = (tool: string, from: Element, e: PointerEvent<HTMLButtonElement>, view: Window) => {
    const entry: OpenSession = { tool, cancel: () => session.cancel() };
    const done = () => { open.current.delete(entry); };
    const session = openPointerSession(from, e, {
      onEnd: () => { done(); swallowNextClick(view); },
      onCancel: done,
    }, { capture: false, escape: false });
    if (session.active) open.current.add(entry);
  };
  const press = (tool: Tool, e: PointerEvent<HTMLButtonElement>) => {
    const payload = isPrimaryPress(e) ? carryTool?.(tool) ?? null : null;
    if (payload === null) return;
    const origin = { clientX: e.clientX, clientY: e.clientY };
    const from = e.currentTarget;
    const id = e.pointerId;
    const view = from.ownerDocument.defaultView ?? window;
    let moved = false;
    let withdrawn = false;
    const entry: OpenSession = {
      tool: tool.id,
      cancel: () => carry.cancel(),
      withdraw: () => { withdrawn = true; carry.cancel(); },
    };
    const carry: Carry = startCarry(from, e, payload, {
      onMove: (m) => {
        moved ||= pastDragThreshold(origin, m, dragPx);
        if (!moved || !carryGhost) return;
        const at = { left: m.clientX, top: m.clientY };
        ghostOf(id, (g) => (g ? { ...g, at } : { node: carryGhost(tool), from, at }));
      },
      onEnd: ({ event }) => {
        open.current.delete(entry);
        moved ||= pastDragThreshold(origin, event, dragPx);
        ghostOf(id, () => undefined);
        // The release's click would pick whatever button it lands on (a lone tool, or a stack that opens its menu).
        if (moved) swallowNextClick(view, { pointerId: id });
      },
      onCancel: (reason) => {
        open.current.delete(entry);
        ghostOf(id, () => undefined);
        // Escape, or the tool going while the pointer is down, backs out of the press: its release must pick nothing
        // either.
        if (reason === 'escape' || withdrawn) swallowRelease(tool.id, from, e, view);
      },
    }, { slop: dragPx });
    if (carry.active) open.current.add(entry);
  };
  const withdraw = (offers: (tool: string) => boolean) => {
    for (const entry of [...open.current]) if (entry.withdraw && !offers(entry.tool)) entry.withdraw();
  };
  return {
    press,
    withdraw,
    ghost: [...ghosts].map(([id, g]) => <DragGhost key={id} at={g.at} from={g.from} centered bare>{g.node}</DragGhost>),
  };
}
