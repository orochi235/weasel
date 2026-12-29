import type { Tool } from 'tools/overlayBinding';
import { presetBuiltinTools, presetOwnTools, type EnabledPresets } from './features';
import { isDev } from '@weasel-js/react';
import { toolIdsOf, type GestureBinding, type ToolEntry } from '@weasel-js/routing';
import { BUILTIN_TOOL_IDS, type BuiltinToolId } from './props';
import { setOwn, getOwn } from '@weasel-js/registry';

/** The patch form of `<SceneCanvas tools>`: per id, `true` mounts that
 *  built-in, `false` leaves it out, and a tool adds or replaces one. */
export type ToolsPatch = Record<string, Tool | true | false>;

/** One tool per built-in id, mounted or not. */
export type BuiltinTools = Record<BuiltinToolId, Tool>;

export interface ResolveToolRegistryArgs {
  builtins: BuiltinTools;
  /** Tools the enabled presets' `build`s offer by id, over `builtins`. Where it holds the id of a preset's own
   *  tool, it holds the winner of the two (`usePresetBuilds`), which is mounted in the own tool's place. */
  offered?: Readonly<Record<string, Tool>>;
  /** Built-ins asked for, by id or by set. */
  defaultTools?: readonly ToolEntry<string>[];
  /** The presets the canvas runs with, each bringing the tools it names. */
  enabled: EnabledPresets;
  patch: ToolsPatch | null;
  /** Whether an insert of a kind builds a node on the canvas. Given, a preset's own tool that could do
   *  nothing but insert kinds nothing builds is left out, so it cannot be chosen. A `patch`
   *  tool at that id is the caller's and is mounted unchecked, as at any other id. */
  insertBuilds?: (kind: string) => boolean;
  /** Whether to warn about a patch entry that is probably a mistake. */
  dev?: boolean;
  /** The warnings already given, by message, so a caller resolving on every render says each once. */
  warned?: Set<string>;
}

/**
 * The tool registry a canvas mounts when it is not handed a whole `ToolsApi`.
 *
 * Built-ins come first, in `BUILTIN_TOOL_IDS` order whatever order they were
 * asked for in, then the presets' own tools in preset order; a patch tool
 * replaces a mounted one where it stands, and any other is appended in patch
 * order. A palette keeps that order for tools its own order does not name.
 * Replacing a tool that is mounted only because a preset implies it is the
 * documented way to restyle it, so only a patch tool for an id `defaultTools`
 * also names is warned about.
 */
export function resolveToolRegistry(args: ResolveToolRegistryArgs): Record<string, Tool> {
  const { builtins, enabled, patch, dev = isDev() } = args;
  const warn = (message: string): void => {
    if (args.warned?.has(message)) return;
    args.warned?.add(message);
    console.warn(message);
  };
  const offered: Record<string, Tool> = { ...builtins, ...args.offered };
  const defaultTools = toolIdsOf(args.defaultTools ?? []);
  const registry: Record<string, Tool> = {};
  const preset = presetBuiltinTools(enabled);
  const ownTools = presetOwnTools(enabled);
  const ids = [...new Set<string>([...BUILTIN_TOOL_IDS, ...Object.keys(offered)])];
  for (const id of ids) {
    const patched = patch ? getOwn(patch, id) : undefined;
    if (patched === false || !Object.hasOwn(offered, id)) continue;
    // A preset's own tool asked for otherwise mounts in preset order below.
    const asked = Object.hasOwn(ownTools, id)
      ? defaultTools.includes(id)
      : patched === true || defaultTools.includes(id) || preset.has(id);
    if (asked) setOwn(registry, id, offered[id]);
  }
  const leftOut = new Set<string>();
  for (const [id, own] of Object.entries(ownTools)) {
    const patched = patch ? getOwn(patch, id) : undefined;
    if (patched === false) continue;
    // A caller's replacement is mounted as given, as one at any other id is.
    if (typeof patched === 'object') {
      setOwn(registry, id, patched);
      continue;
    }
    const tool = args.offered && Object.hasOwn(args.offered, id) ? args.offered[id]! : own;
    if (args.insertBuilds && insertsNothing(tool, args.insertBuilds)) {
      if (dev) warn(`[SceneCanvas] tool "${id}" is left out: no insert factory on this canvas builds the kind it inserts`);
      // `defaultTools` naming it mounted it among the built-ins above.
      if (Object.hasOwn(registry, id)) delete registry[id];
      leftOut.add(id);
      continue;
    }
    setOwn(registry, id, tool);
  }
  for (const [id, value] of Object.entries(patch ?? {})) {
    if (value === false || leftOut.has(id)) continue;
    if (value === true) {
      if (dev && !Object.hasOwn(offered, id) && !Object.hasOwn(ownTools, id)) {
        warn(`[SceneCanvas] tools.${id}=true names no tool this canvas offers; ignoring`);
      }
      continue;
    }
    if (dev && Object.hasOwn(registry, id) && (defaultTools as string[]).includes(id)) {
      warn(`[SceneCanvas] tools prop overrides bundled "${id}" tool`);
    }
    setOwn(registry, id, value);
  }
  return registry;
}

/** Whether `b` fires only during a gesture its own tool has in flight, as the held Space that repositions a draw does. */
function needsOwnGesture(b: GestureBinding): boolean {
  const phase = 'phase' in b.spec ? b.spec.phase : undefined;
  if (phase === undefined || typeof phase === 'string') return phase === 'engaged';
  return phase.length > 0 && phase.every((atom) => atom.channel === '&' && atom.phase === 'engaged');
}

/**
 * Whether every gesture `tool` can begin is an `insert` of a kind nothing on the canvas builds, so
 * choosing it could do nothing. A binding whose params are a thunk, or name no kind, could build
 * anything and keeps the tool; one that only joins the tool's own gesture has none to join, and does not.
 */
export function insertsNothing(tool: Tool, builds: (kind: string) => boolean): boolean {
  const begins = (tool.bindings ?? []).filter((b: GestureBinding) => !needsOwnGesture(b));
  if (begins.length === 0) return false;
  return begins.every((b) => {
    if (b.actionId !== 'insert') return false;
    const params = b.opts?.params;
    const kind = typeof params === 'object' && params !== null ? (params as { kind?: unknown }).kind : undefined;
    return typeof kind === 'string' && !builds(kind);
  });
}
