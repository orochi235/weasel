import { useEffect, useMemo, useRef, useState } from 'react';
import { EDITOR_ACTIONS, EDITOR_PREFS_KEY } from '@weasel-js/editor';
import {
  type Contribution, SceneCanvas, defaultNodeRouting, useScene, type NodePropertiesEntry, type ToolDef, type ToolsApi,
} from '@weasel-js/core';
import { useActionsRegistry, useOptionalDepRegistry, useCommand } from '@weasel-js/routing/react';
import {
  overriddenBindings, actionItems, actionShortcuts, checkEnabled, createActionDeps, eligibleNow, routesForSpec,
  type Action, type DepRegistry,
} from '@weasel-js/routing';
import { actionIcon } from '@weasel-js/ui/components/Icon';
import { appCommandsContribution, type AppCommands } from '../appCommands';
import { DRAW_PREFERENCES_COMMAND } from '../appCommands/actions';
import { createMeasurements, createMeasurementsContribution } from '@weasel-js/measure';
import { ANNOTATION_LAYER, DRAW_LAYERS, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from '../drawDocument';
import { DRAW_FEATURES } from '../drawFeatures';
import { useFileCommands } from '../fileCommands';
import { useDebugCommands } from './devRoutes';
import { DRAW_NODE_PROPERTIES } from './drawPresets';
import { GESTURE_CATALOG_KEYS, type DeclaredRoute, type ToolSurface, type ToolEntry, type ActionEntry, type CallbackRef, type CallbackSource } from './registryEntries';
import s from './RegistryInspector.module.css';
import { KIT_TOOL_IDS } from '@weasel-js/editing';
import { slottedTools, toolSetSignature } from '@weasel-js/devtools';
import { getOwn, hasOwnKey } from '@weasel-js/registry';
import { useLatest } from '@weasel-js/react';
import { useRegisteredActions } from '@weasel-js/ui/components/Prefs';

export interface RegistrySnapshot {
  readonly tools: readonly ToolEntry[];
  readonly actions: readonly ActionEntry[];
  readonly properties: readonly NodePropertiesEntry[];
}

interface ProbeProps {
  onSnapshot(s: RegistrySnapshot): void;
}

const noop = () => {};

/** The app's own commands at rest: what the probe's copies of them read. */
const IDLE_COMMANDS: AppCommands = {
  gridVisible: false, toggleGrid: noop, snapToGrid: false, toggleSnap: noop, snapping: true, toggleSnapping: noop, rulersVisible: false, toggleRulers: noop, boundToContent: true, toggleBoundToContent: noop,
  symmetryOn: false, toggleSymmetry: noop,
  openPalette: noop,
  chromeHidden: () => false, toggleChrome: noop,
};
const AMBIENT = [appCommandsContribution(() => IDLE_COMMANDS)];

/** Mounts a hidden SceneCanvas with the exhaustive tool bundle and the app's features, own commands, measurements,
 *  the editor shell's Preferences, and file commands, lets it auto-wire their actions into the surrounding `ActionsProvider`, and
 *  calls `onSnapshot` with the resulting tool/action lists on every change. */
export function RegistryProbe({ onSnapshot }: ProbeProps) {
  const scene = useScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({
    systemLayers: [...DRAW_LAYERS],
    initial: [],
  });
  // The measurements' commands, which the app's measurement row menu names, as the workspace contributes them.
  const [measurements] = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }));
  const ambient = useMemo(() => [...AMBIENT, createMeasurementsContribution(scene as never, measurements)], [scene, measurements]);
  useDebugCommands();
  const { label: prefsLabel, ...prefsOptions } = DRAW_PREFERENCES_COMMAND;
  useCommand(EDITOR_ACTIONS.preferences, prefsLabel, noop, { ...prefsOptions, keys: EDITOR_PREFS_KEY });
  useFileCommands({
    scene, filename: 'probe', paperSize: 'letter',
    setFilename: noop, showFirstPage: noop, leaveMode: noop, page: null,
  });

  // `onToolsCreated` fires every render because `useTools` synthesizes a new ToolsApi literal
  // each render. Track what the tools declare, not the literal, to avoid a render loop.
  const [toolsRegistrySig, setToolsRegistrySig] = useState<string>('');
  const toolsRef = useRef<{ api: ToolsApi; presetEntries: readonly Contribution[] } | null>(null);
  const handleToolsCreated = (api: ToolsApi, presetEntries: readonly Contribution[]) => {
    toolsRef.current = { api, presetEntries };
    const sig = toolSetSignature(api, presetEntries);
    setToolsRegistrySig((prev) => (prev === sig ? prev : sig));
  };
  const actionsList = useRegisteredActions();
  const depReg = useOptionalDepRegistry();
  // The overrides in force, so tool rows read the bindings the action rows (overridden by the registry) do.
  const bindingOverrides = useActionsRegistry()?.bindingOverrides();
  const actionsByID = useMemo(() => new Map<string, unknown>(actionsList.map((a) => [a.id, a])), [actionsList]);

  const toolEntries: readonly ToolEntry[] = useMemo(() => {
    void toolsRegistrySig;
    if (!toolsRef.current) return [];
    const { api: tools, presetEntries } = toolsRef.current;
    // Every slot: wheel zoom is ambient, and move, resize and rotate are the presets'.
    return slottedTools(tools, presetEntries)
      .map(({ slot, tool: declared }): ToolEntry => {
        const t = bindingOverrides?.size
          ? { ...declared, bindings: overriddenBindings(declared.bindings ?? [], declared.id, bindingOverrides) }
          : declared;
        const def = t.def as ToolDef | undefined;
        const callbacks = def ? collectToolCallbacks(def) : [];
        const declaredRoutes = collectDeclaredRoutes(def, t.bindings, callbacks, actionsByID);
        // Catalog view: the distinct route signatures this tool contributes.
        const routes = [...new Set(declaredRoutes.map((r) => r.route))];
        // Read the Tool, not the def: a hook can attach an overlay to the
        // returned Tool rather than declaring it, and reading the def alone
        // reports "emits no overlay" for an overlay-only ambient tool.
        const surface = summarizeSurface(t as Parameters<typeof summarizeSurface>[0]);
        return {
          kind: 'tool',
          id: t.id,
          label: def?.presentation?.label ?? t.id,
          hookName: def?.hookName,
          cursor: typeof t.cursor === 'string' ? t.cursor : undefined,
          routes,
          declaredRoutes,
          slot,
          switchShortcut: getOwn(tools.shortcuts, t.id)?.[0],
          hotkey: def?.hotkey,
          presentation: def?.presentation ? {
            label: def.presentation.label,
            group: def.presentation.group,
            icon: actionIcon(def.presentation.icon),
          } : undefined,
          surface,
          capabilities: {
            onActivate: !!def?.onActivate,
            onDeactivate: !!def?.onDeactivate,
          },
          callbacks,
        };
      });
  }, [toolsRegistrySig, actionsByID, bindingOverrides]);

  const actionEntries: readonly ActionEntry[] = useMemo(() => actionsList.map((a): ActionEntry => ({
    kind: 'action',
    id: a.id,
    label: a.label ?? a.id,
    bindingShortcut: actionShortcuts(a)[0],
    shortcut: a.shortcut,
    group: a.group,
    icon: actionIcon(a.icon),
    items: actionItems(a).map((i) => ({ key: i.key, label: i.label, ...(i.icon ? { icon: i.icon } : {}) })),
    enabled: snapshotEnabled(a, depReg),
    callbacks: collectActionCallbacks(a),
    defaultBinding: a.defaultBinding,
  })), [actionsList, depReg]);

  const onSnapshotRef = useLatest(onSnapshot);
  useEffect(() => {
    onSnapshotRef.current({ tools: toolEntries, actions: actionEntries, properties: DRAW_NODE_PROPERTIES });
  }, [toolEntries, actionEntries, onSnapshotRef]);

  return (
    <div aria-hidden="true" inert className={s.hidden}>
      <SceneCanvas
        aria-label="Registry probe"
        scene={scene}
        width={200}
        height={200}
        features={DRAW_FEATURES} defaultTools={KIT_TOOL_IDS}
        ambient={ambient}
        routing={defaultNodeRouting}
        onToolsCreated={handleToolsCreated}
      />
    </div>
  );
}


/** Every route a tool declares, in declaration order. Routes are not de-duped: several bindings
 *  legitimately format to the same string while dispatching to different actions — select
 *  declares three predicate-target drags (resize / rotate / move) and the grammar renders every
 *  one of them `[*:*] drag => predicate`.
 *
 *  `bindings` is read off the runtime `Tool`, not off `def`, because that's what the dispatcher
 *  reads: a hook is free to attach bindings to the returned Tool instead of declaring them in
 *  the def. */
export function collectDeclaredRoutes(
  def: ToolDef | undefined,
  bindings: ToolDef['bindings'],
  _callbacks: readonly CallbackRef[],
  actionsByID: ReadonlyMap<string, unknown>,
): readonly DeclaredRoute[] {
  const out: DeclaredRoute[] = [];
  for (const { route, actionId } of bindingRouteRefs(bindings ?? def?.bindings)) {
    // Bindings are plain object literals, so the source-tag plugin has no function to tag.
    // Cite the action's invoker instead.
    out.push({ route, actionId, source: bestActionHandlerSource(actionsByID.get(actionId)) });
  }
  return out;
}

function bindingRouteRefs(
  bindings: ToolDef['bindings'],
): readonly { route: string; actionId: string }[] {
  if (!bindings || bindings.length === 0) return [];
  const out: { route: string; actionId: string }[] = [];
  for (const b of bindings) {
    for (const route of routesForSpec(b.spec)) {
      out.push({ route, actionId: b.actionId });
    }
  }
  return out;
}

/** The most relevant source-tagged function on an Action: the invoker methods in dispatch
 *  order, then `enabled`. Undefined when no member is tagged (prod builds, or files outside
 *  the Vite plugin's include set). */
function bestActionHandlerSource(action: unknown): CallbackSource | undefined {
  if (!action || typeof action !== 'object') return undefined;
  const a = action as { enabled?: unknown; invoker?: Record<string, unknown> };
  const inv = a.invoker;
  if (inv && typeof inv === 'object') {
    for (const key of ['start', 'run', 'move', 'end', 'cancel'] as const) {
      const s = sourceOf(inv[key]);
      if (s) return s;
    }
    // Fall through to any other invoker member that happens to be tagged.
    for (const v of Object.values(inv)) {
      const s = sourceOf(v);
      if (s) return s;
    }
  }
  return sourceOf(a.enabled);
}

/** Boolean-only digest of a tool's input surface: which gesture kinds its
 *  bindings declare, and what it emits. Route signatures carry the per-target
 *  detail; this is the at-a-glance row. */
export function summarizeSurface(tool: { bindings?: readonly { spec: { kind: string } }[]; cursor?: unknown; overlay?: unknown }): ToolSurface {
  const gestures = Object.fromEntries(GESTURE_CATALOG_KEYS.map((k) => [k, false])) as Record<string, boolean>;
  for (const b of tool.bindings ?? []) {
    if (hasOwnKey(gestures, b.spec.kind)) gestures[b.spec.kind] = true;
  }
  return {
    gestures: gestures as ToolSurface['gestures'],
    outputs: {
      cursor: tool.cursor !== undefined,
      overlay: tool.overlay !== undefined,
    },
  };
}

/** An action's `enabled` answer with the deps it requires, behind its eligibility rule, as chrome asks it; `undefined` when it has no predicate and is eligible. */
export function snapshotEnabled(action: Action, depReg: DepRegistry | null): ActionEntry['enabled'] {
  if (!eligibleNow(action, depReg?.get('ruleCtx'))) return { enabled: false, reason: 'ineligible' };
  if (!action.enabled) return undefined;
  const { enabled, reason } = checkEnabled(action, depReg ? createActionDeps(action, depReg) : undefined);
  return enabled ? { enabled: true } : { enabled: false, reason: reason ?? 'disabled' };
}

/** Reads `__source` attached to a function value by the dev-only
 *  `weasel:callback-source` Vite plugin. Returns undefined in prod builds
 *  or when the plugin's `include` glob misses the file. */
function sourceOf(fn: unknown): CallbackSource | undefined {
  if (typeof fn !== 'function') return undefined;
  const src = (fn as { __source?: CallbackSource }).__source;
  return src && typeof src.file === 'string' ? src : undefined;
}

function pushCallback(out: CallbackRef[], label: string, fn: unknown): void {
  const source = sourceOf(fn);
  if (source) out.push({ label, source });
}

function collectToolCallbacks(def: ToolDef): readonly CallbackRef[] {
  const out: CallbackRef[] = [];
  pushCallback(out, 'onActivate', def.onActivate);
  pushCallback(out, 'onDeactivate', def.onDeactivate);
  if (typeof def.cursor === 'function') pushCallback(out, 'cursor', def.cursor);
  return out;
}

function collectActionCallbacks(action: unknown): readonly CallbackRef[] {
  const out: CallbackRef[] = [];
  if (!action || typeof action !== 'object') return out;
  const a = action as { enabled?: unknown; invoker?: unknown };
  pushCallback(out, 'enabled', a.enabled);
  if (a.invoker && typeof a.invoker === 'object') {
    for (const [k, v] of Object.entries(a.invoker as Record<string, unknown>)) {
      pushCallback(out, `invoker.${k}`, v);
    }
  }
  return out;
}
