import type { Action, Contribution, ResolvedBindingOverrides, Tool, ToolDef, ToolsApi } from '@weasel-js/core';
import { buildRouteRegistry, type Conflict, type RegistryEntry } from '@weasel-js/core/routing';
import { overriddenBindings, reportRouteConflicts, type ToolShortcuts } from '@weasel-js/routing';
import { routedEntries } from '@weasel-js/routing/internal';
import { useMemo, useRef, useState } from 'react';

/** The ids a canvas mounted in each of its two tool slots, sorted, and those of the entries its presets brought
 *  beside its tools. */
export interface ToolSlots {
  registry: readonly string[];
  ambient: readonly string[];
  contribution?: readonly string[];
}

/** Where a canvas holds an entry: its tool registry, its ambient slot, or beside both, as a preset's contribution. */
export type ToolSlot = 'registry' | 'ambient' | 'contribution';

/** What {@link useToolReflection} reads off a canvas: its tools and its presets' entries, their slots and keys, and its routes and their conflicts. */
export interface ToolReflection {
  /** Hand to `<SceneCanvas onToolsCreated>`. */
  onToolsCreated: (api: ToolsApi, presetEntries?: readonly Contribution[]) => void;
  defs: readonly ToolDef[];
  /** Every entry the dispatcher walks: the tools, then what the presets brought beside them. */
  tools: readonly Tool[];
  /** The entries the dispatcher routes to, one per id, in its walk order: an id in several slots is its ambient entry,
   *  else its preset contribution, else its registry tool. What `ResolutionView.tools` takes. */
  bindingTools: readonly Tool[];
  slots: ToolSlots;
  /** The keys that switch to each tool, as the canvas reads them (`ToolsApi.shortcuts`). */
  shortcuts: ToolShortcuts;
  routes: readonly RegistryEntry[];
  conflicts: readonly Conflict[];
  /** The tool in the active slot (`ToolsApi.active`), or `''` with none. */
  activeToolId: string;
  /** Every held tool, oldest first (`ToolsApi.hotkeyStack`), as the dispatcher's hotkey tier walks it. */
  hotkeyStack: readonly string[];
}

/** The slot a dev page shows for tool `id`: the first holding it, in the order {@link slottedTools} keeps them. */
export function toolSlotOf(slots: ToolSlots, id: string): ToolSlot {
  if (slots.registry.includes(id)) return 'registry';
  return !slots.ambient.includes(id) && slots.contribution?.includes(id) ? 'contribution' : 'ambient';
}

function taggedTools(
  api: Pick<ToolsApi, 'registry' | 'ambient'>, presetEntries: readonly Contribution[],
): readonly { slot: ToolSlot; tool: Tool }[] {
  return [
    ...Object.values(api.registry).map((tool) => ({ slot: 'registry' as const, tool })),
    ...api.ambient.map((tool) => ({ slot: 'ambient' as const, tool: tool as Tool })),
    ...presetEntries.map((tool) => ({ slot: 'contribution' as const, tool: tool as Tool })),
  ];
}

/** Every tool `api` mounts and every one of `presetEntries`, once each: an id in several keeps its registry entry,
 *  else its ambient one. */
export function slottedTools(
  api: Pick<ToolsApi, 'registry' | 'ambient'>, presetEntries: readonly Contribution[] = [],
): readonly { slot: ToolSlot; tool: Tool }[] {
  const seen = new Set<string>();
  const out: { slot: ToolSlot; tool: Tool }[] = [];
  for (const entry of taggedTools(api, presetEntries)) {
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

/** What `api`'s tool set and `presetEntries` declare, serialized: it changes when a tool joins, leaves, or changes
 *  slot, and when one keeps its id but declares new bindings, cursor, keys or presentation. */
export function toolSetSignature(
  api: Pick<ToolsApi, 'registry' | 'ambient'> & { shortcuts?: ToolsApi['shortcuts'] }, presetEntries: readonly Contribution[] = [],
): string {
  const slots = [...Object.keys(api.registry), ...api.ambient.map((t) => `~${t.id}`), ...presetEntries.map((t) => `+${t.id}`)].sort();
  const tools = taggedTools(api, presetEntries).map(({ slot, tool }) => {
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
const NO_HELD: readonly string[] = [];

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, i) => id === b[i]);

/** The canvas's tool set as last reported. */
interface Reported { api: ToolsApi; presetEntries: readonly Contribution[] }

const slottedIn = (r: Reported | null): ReturnType<typeof slottedTools> => (r ? slottedTools(r.api, r.presetEntries) : []);

/** What a canvas's live tool set and its presets' entries declare: their defs, their routes, and where two of them tie. */
export function useToolReflection({ actions = NO_ACTIONS, bindingOverrides }: ToolReflectionScope = {}): ToolReflection {
  // `useTools` rebuilds the api literal each render, so track what it declares rather than
  // its identity, and the routed tool apart, so we don't spin in a render loop.
  const toolsRef = useRef<Reported | null>(null);
  const lastToolsRef = useRef<readonly Tool[]>([]);
  const generationRef = useRef(0);
  const [toolsSig, setToolsSig] = useState<string>('');
  const [activeToolId, setActiveToolId] = useState<string>('');
  const [hotkeyStack, setHotkeyStack] = useState<readonly string[]>(NO_HELD);
  const onToolsCreated = (api: ToolsApi, presetEntries: readonly Contribution[] = []) => {
    toolsRef.current = { api, presetEntries };
    setActiveToolId(api.active ?? '');
    // Compared by content: the api is rebuilt each render, and a new array each time would loop.
    setHotkeyStack((prev) => (sameIds(prev, api.hotkeyStack) ? prev : [...api.hotkeyStack]));
    // The signature cannot see a function or eligibility change, but `useTools` keeps a tool's object
    // while it is unchanged, so a new object is a new tool. A preset's entry is rebuilt with the host's select
    // options, inline ones each render, so those go by the signature alone.
    const tools = taggedTools(api, []).map(({ tool }) => tool);
    const last = lastToolsRef.current;
    if (tools.length !== last.length || tools.some((t, i) => t !== last[i])) {
      lastToolsRef.current = tools;
      generationRef.current += 1;
    }
    const sig = `${generationRef.current}:${toolSetSignature(api, presetEntries)}`;
    setToolsSig((prev) => (prev === sig ? prev : sig));
  };

  // Every slot gets reflected: wheel zoom is ambient, and move, resize and rotate are a preset's. Routes live on
  // the Tool (`bindings`), not the authored def, so the reflection consumers take the Tools.
  const toolList = useMemo<readonly Tool[]>(() => {
    void toolsSig;
    return slottedIn(toolsRef.current).map(({ tool }) => tool);
  }, [toolsSig]);

  // The entry each id routes to, as the dispatcher picks it (`routedEntries`): the display slots above keep an id's
  // registry entry, which is not the one that routes when an ambient or preset entry shares its id.
  const routed = useMemo(() => {
    void toolsSig;
    const reported = toolsRef.current;
    if (!reported) return [];
    return [...routedEntries<Tool>({
      tools: reported.api.registry,
      contributions: reported.presetEntries as readonly Tool[],
      ambient: reported.api.ambient as readonly Tool[],
    }).values()];
  }, [toolsSig]);
  const bindingTools = useMemo<readonly Tool[]>(() => routed.map(({ entry }) => entry), [routed]);

  const toolDefs = useMemo<readonly ToolDef[]>(
    () => toolList.flatMap((t) => (t.def ? [t.def as ToolDef] : [])),
    [toolList],
  );

  const toolSlots = useMemo(() => {
    void toolsSig;
    const slotted = slottedIn(toolsRef.current);
    const idsIn = (slot: ToolSlot) => slotted.filter((e) => e.slot === slot).map((e) => e.tool.id).sort();
    return { registry: idsIn('registry'), ambient: idsIn('ambient'), contribution: idsIn('contribution') };
  }, [toolsSig]);

  // The bindings as the dispatcher reads them, overrides laid over each routed entry's own.
  const routedInForce = useMemo(() => routed.map(({ slot, entry }) => ({
    slot,
    tool: bindingOverrides?.size
      ? { ...entry, bindings: overriddenBindings(entry.bindings ?? [], entry.id, bindingOverrides) }
      : entry,
  })), [routed, bindingOverrides]);
  const routes = useMemo(() => buildRouteRegistry(routedInForce.map((e) => e.tool)), [routedInForce]);
  // Registry tools take turns in the active slot, so only ties one scope can hold at once count.
  const conflicts = useMemo(() => reportRouteConflicts({
    registry: routedInForce.filter((e) => e.slot === 'tool').map((e) => e.tool),
    ambient: routedInForce.filter((e) => e.slot !== 'tool').map((e) => e.tool),
    actions,
  }, SILENT), [routedInForce, actions]);
  const shortcuts = useMemo<ToolShortcuts>(() => {
    void toolsSig;
    return toolsRef.current?.api.shortcuts ?? NO_SHORTCUTS;
  }, [toolsSig]);

  return { onToolsCreated, defs: toolDefs, tools: toolList, bindingTools, slots: toolSlots, shortcuts, routes, conflicts, activeToolId, hotkeyStack };
}
