import type { ToolsApi } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { getOwn } from '@weasel-js/registry';
import { useEffect, useRef } from 'react';
import type { RenderContext } from '../instrument/types';

/** The two halves of the trial a scene's tool slot follows. */
export type TrialToolSlot = Pick<RenderContext['trial'], 'activeToolId' | 'setActiveTool'> &
  Partial<Pick<RenderContext['trial'], 'setToolShortcuts'>>;

/**
 * Reports the canvas's live tool keys to the trial, so its rail shows the key each tool answers to.
 * Keeps a scene canvas's active tool and the trial's tool slot one value, in
 * whichever direction it last moved: picking a tool in the trial's palette
 * activates it on the canvas, and a canvas hotkey that changes tool moves the
 * palette with it. A slot naming a tool the canvas has not registered — an
 * annotation tool on the lab's slot, or a path-edit tool the lab holds itself —
 * leaves the canvas where it is.
 *
 * A canvas report is a pick, and moves the slot, only once the canvas has
 * settled and has caught up with any tool this hook asked it to take. It
 * settles as it mounts: first on no tool, then on `opening` (its
 * `defaultActiveTool`, else Select when it has one), and writing those back
 * would undo what the slot says. Once settled, a move from no tool to one is a
 * pick like any other. A tool the slot names that the canvas registers later is
 * pushed to it then. The keys reported are withdrawn as the canvas unmounts.
 *
 * Returns the `onToolsCreated` to hand the `<SceneCanvas>`, chained to the one
 * the caller passes.
 */
export function useSceneToolSlot(
  slot: TrialToolSlot,
  onToolsCreated?: (tools: ToolsApi) => void,
  opening?: string,
): (tools: ToolsApi) => void {
  const tools = useRef<ToolsApi | null>(null);
  // The last active tool the canvas reported, `undefined` before its first report.
  const sceneSaw = useRef<string | null | undefined>(undefined);
  const settled = useRef(false);
  const slotSaw = useRef(slot.activeToolId);
  // The slot's tool when the canvas last reported holding it in its registry.
  const held = useRef<string | null>(null);
  const asked = useRef<Requests>({ current: null, passed: new Set() });
  const latest = useLatest(slot);
  useEffect(() => () => latest.current.setToolShortcuts?.(undefined), [latest]);

  const reported = (next: ToolsApi): void => {
    tools.current = next;
    onToolsCreated?.(next);
    slot.setToolShortcuts?.(
      Object.fromEntries(
        Object.keys(next.registry).map((id) => [id, getOwn(next.shortcuts, id) ?? []]),
      ),
    );
    const before = sceneSaw.current;
    sceneSaw.current = next.active;
    const id = slotSaw.current;
    const holds = id !== null && Object.hasOwn(next.registry, id);
    const newlyHeld = holds && held.current !== id;
    held.current = holds ? id : null;
    if (!caughtUp(asked.current, next.active, before)) return;
    const settling =
      before === undefined ||
      (!settled.current && (next.active === null || next.active === openingOf(next, opening)));
    if (next.active !== null) settled.current = true;
    if (settling || (newlyHeld && next.active === before)) {
      pushTool(asked.current, next, id);
      return;
    }
    if (next.active !== before && next.active !== null && next.active !== slot.activeToolId) {
      // The slot is about to say what the canvas already has; nothing to push back.
      slotSaw.current = next.active;
      slot.setActiveTool(next.active);
    }
  };

  const wanted = slot.activeToolId;
  useEffect(() => {
    if (wanted === slotSaw.current) return;
    slotSaw.current = wanted;
    if (tools.current) pushTool(asked.current, tools.current, wanted);
  }, [wanted]);

  return reported;
}

/** The tool this hook last asked the canvas to take and it has not yet reported, and those it asked for before
 *  that one, which the canvas may still pass through on the way. */
interface Requests {
  current: string | null;
  passed: Set<string>;
}

/** The tool the canvas settles on as it mounts. */
function openingOf(target: ToolsApi, opening: string | undefined): string | null {
  if (opening !== undefined && Object.hasOwn(target.registry, opening)) return opening;
  return Object.hasOwn(target.registry, 'select') ? 'select' : null;
}

/**
 * Whether a report showing `active` can move the slot, ending the request it answers. A report while a request is
 * out is the canvas on its way there, unless the request superseded another and the canvas has gone somewhere
 * neither asked for: the canvas may never report the newer one, when the two land together and leave it where it was.
 */
function caughtUp(
  requests: Requests,
  active: string | null,
  before: string | null | undefined,
): boolean {
  if (requests.current === null) return true;
  const answered = active === requests.current;
  const elsewhere =
    requests.passed.size > 0 &&
    active !== null &&
    active !== before &&
    !requests.passed.has(active);
  if (answered || elsewhere) {
    requests.current = null;
    requests.passed.clear();
  }
  return elsewhere;
}

function pushTool(requests: Requests, target: ToolsApi, id: string | null): void {
  if (id === null || !Object.hasOwn(target.registry, id)) return;
  if (id === (requests.current ?? target.active)) return;
  // `target.active` is the canvas's last report, so the earlier request may still be on its way.
  if (requests.current !== null) requests.passed.add(requests.current);
  requests.current = id;
  target.setActive(id);
}
