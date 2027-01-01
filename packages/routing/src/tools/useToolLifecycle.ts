import { useEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Contribution } from '../contributions/types';
import { isTool, type Tool } from './types';

export interface ToolLifecycleOptions {
  entriesById: ReadonlyMap<string, Contribution<unknown>>;
  /** The active tool's id, and the tools held on a hotkey, as the input scope reports them. */
  active: string | null;
  hotkeyStack: readonly string[];
  /** The active tool changed away from a tool in `entriesById`, or the tool holding the slot left it.
   *  Not called when an empty slot is first filled, nor when the slot moves between tools this canvas does not hold. */
  onSwitch?: (outgoing: string) => void;
}

/**
 * Runs each tool's `onActivate` / `onDeactivate` around the time it is live:
 * holding the active slot, or sitting in the hotkey stack.
 *
 * `onSwitch` runs between the outgoing tools' `onDeactivate` and the incoming
 * tools' `onActivate`, so whatever it ends is over before the new tool hears
 * it is live.
 */
export function useToolLifecycle(opts: ToolLifecycleOptions): void {
  const { active, hotkeyStack, entriesById } = opts;
  // Each live tool as last seen, so one that leaves the registry still hears it is no longer live.
  const liveRef = useRef<ReadonlyMap<string, Tool<unknown>>>(new Map());
  const prevActiveRef = useRef(active);
  // The active tool whose switch-away already ran when it left the registry, until it returns or the slot moves.
  const droppedRef = useRef<string | null>(null);
  const onSwitchRef = useLatest(opts.onSwitch);

  useEffect(() => {
    const prev = liveRef.current;
    const next = new Map<string, Tool<unknown>>();
    for (const id of active === null ? hotkeyStack : [active, ...hotkeyStack]) {
      const entry = entriesById.get(id);
      if (entry && isTool(entry)) next.set(id, entry);
    }
    liveRef.current = next;
    for (const [id, tool] of prev) if (!sameHooks(tool, next.get(id))) fire(id, tool, 'onDeactivate');
    // An empty slot being seeded, or one holding a tool this canvas does not mount, has no outgoing tool, so nothing
    // to end. A tool dropped from the registry while it held the slot is switched away from too.
    const prevActive = prevActiveRef.current;
    const switched = prevActive !== null && prevActive !== active && prevActive !== droppedRef.current && prev.has(prevActive);
    const dropped = active !== null && prev.has(active) && !next.has(active);
    if (switched) onSwitchRef.current?.(prevActive);
    else if (dropped) onSwitchRef.current?.(active);
    const stillGone = active !== null && active === droppedRef.current && !next.has(active);
    droppedRef.current = dropped || stillGone ? active : null;
    prevActiveRef.current = active;
    for (const [id, tool] of next) if (!sameHooks(tool, prev.get(id))) fire(id, tool, 'onActivate');
  });

  useEffect(() => () => {
    const live = liveRef.current;
    liveRef.current = new Map();
    for (const [id, tool] of live) fire(id, tool, 'onDeactivate');
  }, []);
}

/** Whether `b` is live as `a` was: a tool redefined with other focus hooks ends the old and starts the new. */
function sameHooks(a: Tool<unknown>, b: Tool<unknown> | undefined): boolean {
  return b !== undefined && a.onActivate === b.onActivate && a.onDeactivate === b.onDeactivate;
}

function fire(id: string, tool: Tool<unknown>, hook: 'onActivate' | 'onDeactivate'): void {
  const fn = tool[hook];
  if (!fn) return;
  try {
    fn();
  } catch (err) {
    console.error(`weasel: tool "${id}".${hook} threw`, err);
  }
}
