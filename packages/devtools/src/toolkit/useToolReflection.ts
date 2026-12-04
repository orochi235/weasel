import type { Action, ResolvedBindingOverrides, Tool, ToolDef, ToolsApi } from '@weasel-js/core';
import { buildRouteRegistry, type Conflict, type RegistryEntry } from '@weasel-js/core/routing';
import { overriddenBindings, reportRouteConflicts, type ToolShortcuts } from '@weasel-js/routing';
import { useMemo, useRef, useState } from 'react';
import { hasOwnKey } from '@weasel-js/registry';

/** The ids a canvas mounted in each of its two tool slots, sorted. */
export interface ToolSlots { registry: readonly string[]; ambient: readonly string[] }

/** Which of a canvas's two tool slots holds a tool: the registry's, or the ambient one. */
export type ToolSlot = 'registry' | 'ambient';

/** What {@link useToolReflection} reads off a canvas: its tools, their slots and keys, and its routes and their conflicts. */
export interface ToolReflection {
  /** Hand to `<SceneCanvas onToolsCreated>`. */
  onToolsCreated: (api: ToolsApi) => void;
  defs: readonly ToolDef[];
  tools: readonly Tool[];
  slots: ToolSlots;
  /** The keys that switch to each tool, as the canvas reads them (`ToolsApi.shortcuts`). */
  shortcuts: ToolShortcuts;
  routes: readonly RegistryEntry[];
  conflicts: readonly Conflict[];
  /** The tool in the active slot (`ToolsApi.active`), or `''` with none. */
  activeToolId: string;
  /** The held hotkey tool (`ToolsApi.hotkeyEngaged`), as the dispatcher's hotkey stack reads it, or none. */
  hotkeyStack: readonly string[];
}

/** The slot a dev page shows for tool `id`: the registry when it is mounted there, as {@link slottedTools} keeps it. */
export function toolSlotOf(slots: ToolSlots, id: string): ToolSlot {
  return slots.registry.includes(id) ? 'registry' : 'ambient';
}

/** Every tool `api` mounts, once each: an id in both slots keeps its registry entry. */
export function slottedTools(api: Pick<ToolsApi, 'registry' | 'ambient'>): readonly { slot: ToolSlot; tool: Tool }[] {
  const seen = new Set<string>();
  const out: { slot: ToolSlot; tool: Tool }[] = [];
  const tagged = [
    ...Object.values(api.registry).map((tool) => ({ slot: 'registry' as const, tool })),
    ...api.ambient.map((tool) => ({ slot: 'ambient' as const, tool: tool as Tool })),
  ];
  for (const entry of tagged) {
    if (seen.has(entry.tool.id)) continue;
    seen.add(entry.tool.id);
    out.push(entry);
  }
  return out;
}

/** Drops what a signature cannot compare: functions, and React elements (which can hold cycles). */
function signatureReplacer(_key: string, value: unknown): unknown {
  if (typeof value === 'function') return undefined;
  if (value && typeof value === 'object' && '$$typeof' in value) return '<element>';
  return value;
}

/** What `api`'s tool set declares, serialized: it changes when a tool joins, leaves, or changes
 *  slot, and when one keeps its id but declares new bindings, cursor, keys or presentation. */
export function toolSetSignature(api: Pick<ToolsApi, 'registry' | 'ambient'> & { shortcuts?: ToolsApi['shortcuts'] }): string {
  const slots = [...Object.keys(api.registry), ...api.ambient.map((t) => `~${t.id}`)].sort();
  const tools = slottedTools(api).map(({ slot, tool }) => {
    const def = tool.def as ToolDef | undefined;
    return {
      id: tool.id, slot, bindings: tool.bindings, keybinding: tool.keybinding, presentation: tool.presentation,
      cursor: typeof tool.cursor === 'function' ? 'fn' : tool.cursor, overlay: tool.overlay !== undefined,
      def: def && { hookName: def.hookName, hotkey: def.hotkey, presentation: def.presentation },
    };
  });
  return JSON.stringify({ slots, tools, shortcuts: api.shortcuts }, signatureReplacer);
}

/** What lays over the tools' own bindings on the live canvas. */
export interface ToolReflectionScope {
  /** The registered actions, whose bindings take part in conflicts. */
  actions?: readonly Action[];
  /** The binding overrides in force (the actions registry's `bindingOverrides()`). */
  bindingOverrides?: ResolvedBindingOverrides | undefined;
}

const NO_ACTIONS: readonly Action[] = [];
const SILENT = (): void => {};
const NO_SHORTCUTS: ToolShortcuts = {};

/** What a canvas's live tool set declares: its defs, its routes, and where two of them tie. */
export function useToolReflection({ actions = NO_ACTIONS, bindingOverrides }: ToolReflectionScope = {}): ToolReflection {
  // `useTools` rebuilds the api literal each render, so track what it declares rather than
  // its identity, and the routed tool apart, so we don't spin in a render loop.
  const toolsRef = useRef<ToolsApi | null>(null);
  const lastToolsRef = useRef<readonly Tool[]>([]);
  const generationRef = useRef(0);
  const [toolsSig, setToolsSig] = useState<string>('');
  const [activeToolId, setActiveToolId] = useState<string>('');
  const [heldToolId, setHeldToolId] = useState<string>('');
  const onToolsCreated = (api: ToolsApi) => {
    toolsRef.current = api;
    setActiveToolId(api.active ?? '');
    setHeldToolId(api.hotkeyEngaged ?? '');
    // The signature cannot see a function or eligibility change, but `useTools` keeps a tool's object
    // while it is unchanged, so a new object is a new tool.
    const tools = slottedTools(api).map(({ tool }) => tool);
    const last = lastToolsRef.current;
    if (tools.length !== last.length || tools.some((t, i) => t !== last[i])) {
      lastToolsRef.current = tools;
      generationRef.current += 1;
    }
    const sig = `${generationRef.current}:${toolSetSignature(api)}`;
    setToolsSig((prev) => (prev === sig ? prev : sig));
  };

  // Both slots get reflected — ambient is where resize / rotate / wheel-zoom live. Routes live
  // on the Tool (`bindings`), not the authored def, so the reflection consumers take the Tools.
  const toolList = useMemo<readonly Tool[]>(() => {
    void toolsSig;
    const tools = toolsRef.current;
    return tools ? slottedTools(tools).map(({ tool }) => tool) : [];
  }, [toolsSig]);

  const toolDefs = useMemo<readonly ToolDef[]>(
    () => toolList.flatMap((t) => (t.def ? [t.def as ToolDef] : [])),
    [toolList],
  );

  const toolSlots = useMemo(() => {
    void toolsSig;
    const tools = toolsRef.current;
    if (!tools) return { registry: [] as string[], ambient: [] as string[] };
    return {
      registry: Object.keys(tools.registry).sort(),
      // A tool in both slots counts as registry, as `slottedTools` lists it.
      ambient: tools.ambient.map((t) => t.id).filter((id) => !hasOwnKey(tools.registry, id)).sort(),
    };
  }, [toolsSig]);

  // The bindings as the dispatcher reads them, overrides laid over each tool's own.
  const slottedInForce = useMemo(() => {
    void toolsSig;
    const tools = toolsRef.current;
    if (!tools) return [];
    return slottedTools(tools).map(({ slot, tool }) => ({
      slot,
      tool: bindingOverrides?.size
        ? { ...tool, bindings: overriddenBindings(tool.bindings ?? [], tool.id, bindingOverrides) }
        : tool,
    }));
  }, [toolsSig, bindingOverrides]);
  const routes = useMemo(() => buildRouteRegistry(slottedInForce.map((e) => e.tool)), [slottedInForce]);
  // Registry tools take turns in the active slot, so only ties one scope can hold at once count.
  const conflicts = useMemo(() => reportRouteConflicts({
    registry: slottedInForce.filter((e) => e.slot === 'registry').map((e) => e.tool),
    ambient: slottedInForce.filter((e) => e.slot === 'ambient').map((e) => e.tool),
    actions,
  }, SILENT), [slottedInForce, actions]);
  const shortcuts = useMemo<ToolShortcuts>(() => {
    void toolsSig;
    return toolsRef.current?.shortcuts ?? NO_SHORTCUTS;
  }, [toolsSig]);
  const hotkeyStack = useMemo(() => (heldToolId ? [heldToolId] : []), [heldToolId]);

  return { onToolsCreated, defs: toolDefs, tools: toolList, slots: toolSlots, shortcuts, routes, conflicts, activeToolId, hotkeyStack };
}
