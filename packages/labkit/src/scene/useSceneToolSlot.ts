import type { Contribution, ToolsApi } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { getOwn } from '@weasel-js/registry';
import { useEffect, useRef, useState } from 'react';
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
 * settled, and only while it names the tool the canvas has live: one overtaken
 * by a later change is not. It settles as it mounts: first on no tool, then on `opening` (its
 * `defaultActiveTool`, else Select when it has one), and writing those back
 * would undo what the slot says. Once settled, a move from no tool to one is a
 * pick like any other. A tool the slot names that the canvas registers later is
 * pushed to it then. The keys are reported as this canvas's own, and withdrawn as it unmounts, which leaves another
 * canvas's report in place.
 *
 * Returns the `onToolsCreated` to hand the `<SceneCanvas>`, chained to the one
 * the caller passes.
 */
export function useSceneToolSlot(
  slot: TrialToolSlot,
  onToolsCreated?: (tools: ToolsApi, presetEntries: readonly Contribution[]) => void,
  opening?: string,
): (tools: ToolsApi, presetEntries?: readonly Contribution[]) => void {
  const tools = useRef<ToolsApi | null>(null);
  // The last active tool the canvas reported or this hook gave it, `undefined` before its first report.
  const sceneSaw = useRef<string | null | undefined>(undefined);
  const settled = useRef(false);
  const slotSaw = useRef(slot.activeToolId);
  // The slot's tool when the canvas last reported holding it in its registry.
  const held = useRef<string | null>(null);
  const latest = useLatest(slot);
  // This canvas's own report, so withdrawing it leaves another canvas's in place.
  const [owner] = useState(() => ({}));
  useEffect(() => () => latest.current.setToolShortcuts?.(undefined, owner), [latest, owner]);

  const reported = (next: ToolsApi, presetEntries: readonly Contribution[] = []): void => {
    tools.current = next;
    const live = next.activeNow();
    onToolsCreated?.(next, presetEntries);
    slot.setToolShortcuts?.(
      Object.fromEntries(
        Object.keys(next.registry).map((id) => [id, getOwn(next.shortcuts, id) ?? []]),
      ),
      owner,
    );
    const before = sceneSaw.current;
    // A later report is stale once the tool moved past it, and the report of the move follows. The first has no
    // `before` to settle against, so a move its own `onToolsCreated` made is a pick, which the slot follows.
    const picked = next.activeNow();
    if (before === undefined && picked !== live) {
      sceneSaw.current = picked;
      if (picked === null) return;
      settled.current = true;
      if (picked !== slot.activeToolId) {
        slotSaw.current = picked;
        slot.setActiveTool(picked);
      }
      return;
    }
    if (before !== undefined && next.active !== picked) return;
    sceneSaw.current = next.active;
    const id = slotSaw.current;
    const holds = id !== null && Object.hasOwn(next.registry, id);
    const newlyHeld = holds && held.current !== id;
    held.current = holds ? id : null;
    const settling =
      before === undefined ||
      (!settled.current && (next.active === null || next.active === openingOf(next, opening)));
    if (next.active !== null) settled.current = true;
    if (settling || (newlyHeld && next.active === before)) {
      // An `onToolsCreated` that just moved the canvas off the slot's own tool keeps its move.
      if (id !== next.active) pushTool(sceneSaw, next, id);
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
    if (tools.current) pushTool(sceneSaw, tools.current, wanted);
  }, [wanted]);

  return reported;
}

/** The tool the canvas settles on as it mounts. */
function openingOf(target: ToolsApi, opening: string | undefined): string | null {
  if (opening !== undefined && Object.hasOwn(target.registry, opening)) return opening;
  return Object.hasOwn(target.registry, 'select') ? 'select' : null;
}

/** Make the slot's tool `id` active on `target`, where it is registered and not active yet, and note it in
 *  `sceneSaw`, so the report of it is no pick. */
function pushTool(
  sceneSaw: { current: string | null | undefined },
  target: ToolsApi,
  id: string | null,
): void {
  if (id === null || !Object.hasOwn(target.registry, id) || id === target.activeNow()) return;
  sceneSaw.current = id;
  target.setActive(id);
}
