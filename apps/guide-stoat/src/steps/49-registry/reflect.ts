import { useMemo, useSyncExternalStore } from 'react';
import { type Contribution } from '@weasel-js/core';
import { actionBindings, liveScope, routesForSpec, type Action, type EligibilityState } from '@weasel-js/routing';
import type { GestureSpec } from '@weasel-js/gestures';
import type { ReflectedEntry, Reflection } from '@weasel-js/registry';
import {
  useOpenKeymap, useOptionalActiveToolContext, useScopedTools, useActionsRegistry, useDepRegistry,
} from '@weasel-js/routing/react';

/** One row of the inspector: a name set as code, what it reads as, and a note on where it came from. */
export interface Row {
  key: string;
  name: string;
  label: string;
  note: string;
}

/** What the inspector lists, each read back from the engine. */
export interface RegistryRows {
  actions: readonly Row[];
  tools: readonly Row[];
  bindings: readonly Row[];
}

/** Anything bindings hang on: a tool, an always-on entry, or an action with bindings of its own. */
interface Owner {
  id: string;
  bindings?: readonly { spec: GestureSpec; actionId: string }[];
  /** When its bindings are live. An action has none: its own always are. */
  eligibility?: Contribution['eligibility'];
}

/** A tool or an always-on entry: an owner of bindings, with a name for a person. */
interface Mounted extends Owner {
  presentation?: { label?: string };
}

const NONE: readonly never[] = [];
const none = () => NONE;
const noSubscribe = () => () => {};

// --8<-- [start:use-entries]
/** A registry's own registrants, live and shadowed, read again each time it announces a change. */
function useEntries<V>(reflection: Reflection<V> | undefined): readonly ReflectedEntry<V>[] {
  return useSyncExternalStore(reflection?.subscribe ?? noSubscribe, () => reflection?.entries() ?? NONE);
}
// --8<-- [end:use-entries]

/** An action as the list shows it: its id, its label, the scope that holds it, and the registrants it covers. One
 *  live at the canvas covers the canvas's own shadowed registrants and, beneath those, the root's for the same id,
 *  its live one included, which takes over once the canvas lets go. */
export function actionRow(
  action: Action, atCanvas: readonly ReflectedEntry<Action>[], atRoot: readonly ReflectedEntry<Action>[],
): Row {
  const here = atCanvas.find((entry) => entry.key === action.id);
  const root = atRoot.find((e) => e.key === action.id);
  // Bottom of the stack first, as `shadowed` lists it.
  const covered = [...(root ? [...root.shadowed, ...(here ? [root.live] : [])] : []), ...(here?.shadowed ?? [])];
  const over = covered.map((registrant) => registrant.value.label ?? registrant.value.id);
  const scope = here ? 'canvas' : root ? 'root' : '';
  return {
    key: action.id,
    name: action.id,
    label: action.label ?? action.id,
    note: over.length > 0 ? `${scope}, over ${over.join(', ')}` : scope,
  };
}

/** Each binding of each owner, one row apiece: the gesture as a route, the action it runs, and its owner, marked
 *  inactive while the engine's own rule, `liveScope`, routes nothing to it. */
function bindingRows(kind: string, owners: readonly Owner[], state: EligibilityState): Row[] {
  const live = ({ id, eligibility }: Owner) => !eligibility || liveScope(id, eligibility, state) !== null;
  return owners.flatMap((owner, n) => (owner.bindings ?? []).map((binding, i) => ({
    key: `${kind}.${n}.${i}`,
    name: routesForSpec(binding.spec).join(', ') || binding.spec.kind,
    label: `→ ${binding.actionId}`,
    note: live(owner) ? owner.id : `${owner.id}, inactive`,
  })));
}

/**
 * Every action the canvas can reach, every tool and always-on entry it mounts, and every binding they declare, those
 * not live now marked, read from the registries that hold them and read again whenever one says it changed. Called
 * beside the canvas, under the same `WeaselProvider`.
 */
// --8<-- [start:use-registry-rows]
export function useRegistryRows(): RegistryRows {
  // The root actions registry. `list` answers from the active scope out to the root, which here is the canvas's own
  // actions, then Stoat's; `subscribe` hears a registration or a release anywhere in the tree.
  const registry = useActionsRegistry();
  const actions = useSyncExternalStore(registry?.subscribe ?? noSubscribe, registry?.list ?? none);
  // The canvas describes itself through a dep it sources, `inspection`, which a read from the root finds in the
  // active scope: its own actions registry, and the always-on entries its presets brought.
  const deps = useDepRegistry();
  const inspection = useSyncExternalStore(deps.subscribe ?? noSubscribe, () => deps.get('inspection'));
  const contributions = useSyncExternalStore(
    inspection?.subscribe ?? noSubscribe, () => inspection?.contributions() ?? NONE,
  );
  // What each node registered itself, the shadowed registrants included: the canvas's scope, and the root.
  const atCanvas = useEntries(inspection?.actions()?.reflection);
  const atRoot = useEntries(registry?.reflection);
  // The tools the canvas published, as its palette reads them.
  const tools = useScopedTools();
  const registered = tools?.registry;
  const mounted = useMemo((): readonly Mounted[] => (registered ? Object.values(registered) : NONE), [registered]);
  const ambient: readonly Mounted[] = tools?.ambient ?? NONE;
  const active = tools?.active ?? null;
  // What decides which bindings are live: the active tool, the tools held on a key, and the open keymap.
  const held = useOptionalActiveToolContext()?.hotkeyStack;
  const openKeymap = useOpenKeymap()?.id ?? null;
  // --8<-- [end:use-registry-rows]

  const actionRows = useMemo(
    () => actions.map((action) => actionRow(action, atCanvas, atRoot)),
    [actions, atCanvas, atRoot],
  );
  const toolRows = useMemo((): Row[] => [
    ...mounted.map((tool) => ({
      key: `tool.${tool.id}`, name: tool.id, label: tool.presentation?.label ?? tool.id,
      note: tool.id === active ? 'active' : '',
    })),
    ...ambient.map((entry, i) => ({
      key: `always.${i}.${entry.id}`, name: entry.id, label: entry.presentation?.label ?? entry.id, note: 'always on',
    })),
  ], [mounted, ambient, active]);
  const bindings = useMemo(() => {
    const state: EligibilityState = { focusedId: active, engagedIds: new Set(held), openKeymap };
    return [
      ...bindingRows('tool', mounted, state),
      ...bindingRows('always', ambient, state),
      ...bindingRows('preset', contributions, state),
      ...bindingRows('action', actions.map((action) => ({ id: action.id, bindings: actionBindings(action) })), state),
    ];
  }, [mounted, ambient, contributions, actions, active, held, openKeymap]);
  return { actions: actionRows, tools: toolRows, bindings };
}
