import { capabilitiesAllowed, type AllowedCapabilities, type CapabilityTag } from '@weasel-js/modes';
import type { Action } from './action';
import type { BoundGesture } from './binding';
import { resolveParams, type InvocationCtx, type BindingOptions } from './invoker';
import type { HotkeyTrigger } from '../../contributions/types';
import { ANY_MODS, type KeyHeldSpec, type ModSpec } from '@weasel-js/gestures';
import { BETWEEN_GESTURES } from './betweenGestures';

/** Canonical id of the consolidated tool-offhand action. One descriptor
 *  serves every tool; the matched binding supplies `params.toolId` to select
 *  which tool to engage while the key is held. */
export const TOOL_OFFHAND_ID = 'tool.offhand';

/** Per-tool spec consumed by `buildToolOffhandBindings`. The key is the
 *  held-key trigger (e.g. ' ' for Space-for-hand). */
export interface ToolOffhandBindingSpec {
  toolId: string;
  key: string | string[];
  capabilities?: readonly CapabilityTag[];
}

/** `KeyboardEvent.key` for a declared `Eligibility.offhand` trigger. The
 *  named keys and the modifiers, in any case, become their DOM names; any
 *  other trigger already is one. */
export function offhandKeyFor(trigger: HotkeyTrigger): string {
  switch (trigger.toLowerCase()) {
    case 'space': return ' ';
    case 'alt': return 'Alt';
    case 'ctrl': case 'control': return 'Control';
    case 'meta': return 'Meta';
    case 'shift': return 'Shift';
    default: return trigger;
  }
}

/** Build the per-tool `BoundGesture` list for the consolidated action's
 *  `defaultBinding`. Each entry pairs a `keyHeld` spec with
 *  `opts.params.toolId`, so the invoker's `start` can pick out which tool
 *  to engage, and is overridden as `tool.offhand.<toolId>`.
 *
 *  An offhand tool engages only between gestures. Swapping the tool out
 *  mid-drag would cancel the drag, and the key is free for the gesture's own
 *  tool to use — Space repositions a shape being drawn. */
export function buildToolOffhandBindings(
  specs: readonly ToolOffhandBindingSpec[],
): BoundGesture[] {
  return specs.map(({ toolId, key, capabilities }) => ({
    spec: { ...heldKeySpec(key), phase: BETWEEN_GESTURES },
    opts: { id: `${TOOL_OFFHAND_ID}.${toolId}`, params: { toolId, ...(capabilities?.length ? { capabilities } : {}) } },
  }));
}

/** The `keyHeld` spec for holding `key` (a `KeyboardEvent.key`, or several).
 *  A modifier key gets every modifier optional, since its own keydown reports
 *  its flag set. Any other key engages with Shift or Alt already down and not
 *  with Cmd or Ctrl, so a letter trigger leaves its browser chord alone.
 *  Every hold-a-key binding builds its spec here, so that rule has one home.
 *  One spec has one modifier rule, so a list mixing modifier and other keys
 *  throws: bind each kind with a spec of its own. */
export function heldKeySpec(key: string | string[]): KeyHeldSpec {
  const keys = [key].flat();
  const modifiers = keys.filter((k) => MODIFIER_KEYS.has(k.toLowerCase())).length;
  if (modifiers > 0 && modifiers < keys.length) {
    throw new Error(
      `weasel: heldKeySpec(${JSON.stringify(key)}) mixes modifier and other keys, which take different modifier rules; give each kind its own spec.`,
    );
  }
  return { kind: 'keyHeld', key, mods: { ...(modifiers > 0 ? ANY_MODS : SHIFT_OR_ALT) } };
}

const MODIFIER_KEYS: ReadonlySet<string> = new Set(['alt', 'altgraph', 'control', 'meta', 'shift']);

// A modifier's own keydown reports its flag set, and which other modifiers are
// already down when it lands is an accident of the order they were pressed in.

const SHIFT_OR_ALT: ModSpec = { alt: 'optional', shift: 'optional' };

export function offhandAllowed(allowed: AllowedCapabilities | undefined, params: Record<string, unknown> | undefined): boolean {
  const tags = params?.capabilities;
  return allowed === undefined || !Array.isArray(tags) || capabilitiesAllowed(allowed, tags);
}

/** Build the consolidated `tool.offhand` action — "hold a key to engage a
 *  secondary tool" (e.g. Space-for-hand). `bindings` enumerates one
 *  `{ spec: keyHeld, opts: { params: { toolId } } }` per tool; the invoker
 *  reads `params.toolId` from the matched binding, pushes the tool id onto
 *  the active-tool context's hotkey stack on `start`, and pops it on `onEnd`.
 *  Mirrors the parametric shape of `tool.activate`. */
export function createToolOffhandAction(bindings: BoundGesture[]): Action {
  return {
    id: TOOL_OFFHAND_ID,
    label: 'Engage tool (offhand)',
    defaultBinding: bindings,
    scope: 'hotkey',
    invoker: {
      timing: 'ongoing',
      start: (ctx: InvocationCtx, opts?: BindingOptions) => {
        const activeTool = ctx.deps.activeTool;
        const toolId = resolveParams(opts?.params)?.toolId as string | undefined;
        if (!activeTool || !toolId) return {};
        const release = activeTool.pushHotkey(toolId, ctx.key?.key);
        return {
          onEnd: () => release(),
        };
      },
    },
    requires: ['activeTool'],
  };
}
