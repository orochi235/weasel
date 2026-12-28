import { isRestingMode, modeLabel, shortcutOn, type ModeDefinition, type ModeMachine, type ReadonlyModeRegistry } from '@weasel-js/modes';
import { isApplePlatform, key, type KeySpec } from '@weasel-js/gestures';
import { ActionDisabledReason, type Action } from '../interactions/actions/action';
import type { ActionDeps } from '../interactions/actions/invoker';
import { returnToModeDefault } from '../tools/returnToModeDefault';
import type { Rule } from '../eligibility';
import type { Contribution } from './types';
import { BETWEEN_GESTURES } from '../interactions/actions/betweenGestures';

/**
 * What each mode shortcut does. A role left out binds nothing, so its key
 * falls through to whatever else the dispatcher has on it.
 */
export interface ModeShortcutHandlers {
  /** Enter mode `id` — the `entry` shortcut. */
  enter?: (id: string) => void;
  /** Whether mode `id` can be entered now. A mode that needs a target it
   *  doesn't have answers no, and its entry key falls through. Default yes. */
  canEnter?: (id: string) => boolean;
  /** Leave the active soft mode, keeping its session to resume. */
  exit?: () => void;
  /** Leave the active soft mode and throw its session away. */
  discard?: () => void;
  /** Commit the active strict mode's transaction. */
  commit?: () => void;
  /** Abandon the active strict mode's transaction. */
  cancel?: () => void;
}

type Role = 'exit' | 'discard' | 'commit' | 'cancel';
const SOFT_LEAVING = ['exit', 'discard'] as const;
const STRICT_LEAVING = ['commit', 'cancel'] as const;
const VERB: Record<Role | 'entry', string> = {
  entry: 'Enter', exit: 'Exit', discard: 'Discard', commit: 'Commit', cancel: 'Cancel',
};

/**
 * A `ModeDefinition` shortcut chord — `'Escape'`, `'Mod+Alt+T'` — as a key spec.
 * Modifier names are case-insensitive; the last segment is the key.
 */
export function modeShortcutSpec(shortcut: string): KeySpec {
  return key(shortcut);
}

/**
 * The registry's declared mode shortcuts as an always-on contribution: one
 * action per shortcut this platform has a chord for, bound to its chord and gated on the mode it acts on —
 * `exit` / `discard` / `commit` / `cancel` while that non-resting mode is active, `entry`
 * while another soft mode or the resting mode (`isRestingMode`) is. A strict mode is left only by its commit or
 * cancel, so no entry key is live inside one; the resting mode opens no transaction, so it counts as soft here
 * whatever its `kind`. With SceneCanvas, pass the same registry to both readers:
 * `<SceneCanvas modes={registry} ambient={[createModeShortcutsContribution(registry, handlers)]} />`.
 *
 * An entry key one mode shares with a soft mode's leaving key is reported as
 * a route conflict unless `canEnter` is given: that is what keeps the entry
 * key from firing inside the other mode.
 *
 * The bindings ride the ambient tier, so the active tool's own binding on the
 * key comes first (Enter finishing a slice, Escape dropping a measurement) and
 * the mode key fires once it declines. Gated on their modes, they outrank an
 * ungated ambient binding (Escape clearing the selection) while their rule
 * holds. They yield while a gesture is in flight, so Escape mid-drag still
 * cancels the drag first. Keys
 * typed into an editable element never reach them. A mode's `exit` and
 * `cancel`, pressed while a tool other than its `defaultTool` is active,
 * return to that tool instead (`returnToModeDefault`), so the next press leaves.
 */
export function createModeShortcutsContribution(
  registry: ReadonlyModeRegistry,
  handlers: ModeShortcutHandlers,
): Contribution<never> {
  const actions: Action[] = [];
  const leaving: Action[] = [];
  const apple = isApplePlatform();
  // The resting mode opens no transaction whatever its kind, so entry keys work from it even when it is declared strict.
  const soft = registry.list().filter((m) => m.kind !== 'strict' || isRestingMode(m.id));
  for (const mode of registry.list()) {
    const entry = shortcutOn(mode.entry?.shortcut, apple);
    const enter = handlers.enter;
    if (entry && enter) {
      // Without `canEnter` an entry key is live in every other mode, so it does not yield there.
      const from = soft.filter((m) => m.id !== mode.id).map((m) => m.id);
      actions.push(shortcutAction(mode, 'entry', entry, { mode: { in: from } },
        () => from.includes(registry.current().id) && (handlers.canEnter?.(mode.id) ?? true),
        () => enter(mode.id), handlers.canEnter !== undefined));
    }
    if (isRestingMode(mode.id)) continue;
    for (const role of mode.kind === 'strict' ? STRICT_LEAVING : SOFT_LEAVING) {
      const shortcut = shortcutOn(mode[role]?.shortcut, apple);
      const run = handlers[role];
      if (!shortcut || !run) continue;
      const backsOut = role === 'exit' || role === 'cancel';
      leaving.push(shortcutAction(mode, role, shortcut, { mode: mode.id },
        () => registry.current().id === mode.id,
        backsOut ? (deps) => { if (!returnToModeDefault(deps)) run(); } : run, false));
    }
  }
  return { id: 'modes.shortcuts', eligibility: { always: true }, actions: [...actions, ...leaving] };
}

/** Options for {@link createModeMachineShortcuts}. */
export interface ModeMachineShortcutsOptions {
  /**
   * What mode `id`, entered by its key, acts on: a node id, `null` for no target, or `undefined`
   * when it cannot be entered now, so its key falls through. Without it no entry key is bound.
   */
  target?: (id: string) => string | null | undefined;
}

/**
 * A mode machine's keys as a contribution, by {@link createModeShortcutsContribution}: every
 * leave-a-mode key, and, given `target`, each entry key the modes declare. An entry key works from
 * normal mode only, since the machine holds one mode at a time. Pass `machine.registry` to the canvas's `modes` prop.
 */
export function createModeMachineShortcuts(
  machine: ModeMachine,
  opts: ModeMachineShortcutsOptions = {},
): Contribution<never> {
  const { target } = opts;
  const targetOf = (id: string): string | null | undefined =>
    target && isRestingMode(machine.registry.current().id) ? target(id) : undefined;
  return createModeShortcutsContribution(machine.registry, {
    ...(target ? {
      canEnter: (id: string) => targetOf(id) !== undefined,
      enter: (id: string) => {
        const targetId = targetOf(id);
        if (targetId !== undefined) machine.enterMode(id, { targetId });
      },
    } : {}),
    exit: () => machine.exitMode(),
    discard: () => machine.discardMode(),
    commit: () => machine.commitMode(),
    cancel: () => machine.cancelMode(),
  });
}

function shortcutAction(
  mode: ModeDefinition,
  role: Role | 'entry',
  shortcut: string,
  eligible: Rule,
  live: () => boolean,
  run: (deps: ActionDeps) => void,
  yields: boolean,
): Action {
  return {
    id: `mode.${mode.id}.${role}`,
    label: `${VERB[role]} ${modeLabel(mode)}`,
    defaultBinding: [{
      spec: { ...modeShortcutSpec(shortcut), phase: BETWEEN_GESTURES },
      opts: { id: `mode.${mode.id}.${role}.key`, yields },
    }],
    eligible,
    requires: ['activeTool', 'modeDefaultTool'],
    // A dispatcher without a rule context still needs the mode gate when invoking the action.
    enabled: () => (live() ? true : ActionDisabledReason.NotApplicable),
    invoker: { timing: 'immediate', run: (deps) => run(deps) },
  };
}
