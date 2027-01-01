import { clampCaptureDpr } from '../../vite/capture/payload';
import type { LabMode } from '@weasel-js/labkit';
import { type ConfigNode, type ConfigSchema, isConfigBranch, withConfigValueAt } from '@weasel-js/labkit/config';
import { systemColorScheme } from '@weasel-js/react';
import type { StoryGlobals } from '../../protocol/messages';
import { effectiveGlobals, followApp, GLOBALS_KEY, type GlobalDeclarations, withStoryGlobals } from '../globals';
import { createPart, getOwn } from '@weasel-js/registry';

/** What a lens compares the story against: the opposite color mode, or globals, args and a DPR of its own. */
export type ForgeComparison =
  | { kind: 'opposite-mode' }
  | {
      kind: 'custom';
      globals?: Readonly<Record<string, string>>;
      args?: Readonly<Record<string, unknown>>;
      dpr?: number;
    };

/** The conditions a compared render runs under. `dpr` is null where the comparison leaves it alone. */
export interface ResolvedConditions {
  globals: StoryGlobals;
  args: Readonly<Record<string, unknown>>;
  dpr: number | null;
}

/** What resolving a comparison reads besides the comparison and the globals it starts from. */
export interface ResolveContext {
  declarations: GlobalDeclarations;
  modeGlobal: string;
  prefersDark: boolean;
  labMode: LabMode;
}

const NO_ARGS: Readonly<Record<string, unknown>> = {};

/** The value-holding leaf of `schema` at dotted `path`, as the compare menu names one; none at a branch or a gap. */
function leafAt(schema: ConfigSchema<unknown>, path: string): ConfigNode | undefined {
  let shape = schema.nodes;
  const segments = path.split('.');
  for (const [i, segment] of segments.entries()) {
    const entry = Object.hasOwn(shape, segment) ? shape[segment] : undefined;
    if (entry === undefined) return undefined;
    if (isConfigBranch(entry)) {
      shape = entry.children;
      continue;
    }
    return i === segments.length - 1 ? entry : undefined;
  }
  return undefined;
}

const sameValue = (a: unknown, b: unknown): boolean =>
  Object.is(a, b) || (typeof a === 'object' && a !== null && describeValue(a) === describeValue(b));

/** Whether `leaf` takes `value`: one of its options where it lists them, else a value of its kind. */
function takes(leaf: ConfigNode, value: unknown): boolean {
  const options = leaf.annotations.options;
  if (options) return options.some((o) => !o.disabled && sameValue(o.value, value));
  switch (leaf.kind) {
    case 'boolean': return typeof value === 'boolean';
    case 'number': return typeof value === 'number';
    case 'color':
    case 'string': return typeof value === 'string';
  }
  const like = leaf.default;
  if (like === undefined || like === null) return true;
  return typeof like === typeof value && Array.isArray(like) === Array.isArray(value) && value !== null;
}

/** The args among `args` each with no leaf in `schema` that takes it. */
export function strayArgs(args: Readonly<Record<string, unknown>>, schema: ConfigSchema<unknown>): string[] {
  return Object.entries(args)
    .filter(([path, value]) => {
      const leaf = leafAt(schema, path);
      return !leaf || !takes(leaf, value);
    })
    .map(([path]) => path);
}

/** Each comparison's args as each schema takes them, kept so a re-resolve answers the same object. */
const argsBySchema = createPart((_args: Readonly<Record<string, unknown>>) => new WeakMap<ConfigSchema<unknown>, Readonly<Record<string, unknown>>>());

/**
 * The args of `args` that a story of `schema` takes: each where the schema has a value-holding leaf at its path that
 * takes its value. A comparison chosen over one story can sit over another; an arg the other has no place for leaves
 * it as it is. `args` itself where every one applies, or where the schema is unknown.
 */
export function argsFor(
  args: Readonly<Record<string, unknown>>,
  schema: ConfigSchema<unknown> | null | undefined,
): Readonly<Record<string, unknown>> {
  if (!schema || args === NO_ARGS) return args;
  const held = argsBySchema(args);
  const known = held.get(schema);
  if (known) return known;
  const stray = new Set(strayArgs(args, schema));
  const taken = stray.size === 0 ? args : Object.fromEntries(Object.entries(args).filter(([path]) => !stray.has(path)));
  held.set(schema, taken);
  return taken;
}

/** The mode `base` shows: `App` as its declaration follows the lab, and `auto` read from the OS. */
function shownMode(base: StoryGlobals, ctx: ResolveContext): string {
  const followed = String(getOwn(followApp(ctx.declarations, base, { mode: ctx.labMode }), ctx.modeGlobal) ?? '');
  return followed === 'auto' ? (ctx.prefersDark ? 'dark' : 'light') : followed;
}

const SWAP: Readonly<Record<string, string>> = { light: 'dark', dark: 'light' };

/**
 * The mode opposite the one `base` shows, from its declaration's `opposite` or else a swap of light and dark; `to`
 * is undefined where it has none.
 */
export function oppositeMode(base: StoryGlobals, ctx: ResolveContext): { from: string; to: string | undefined } {
  const from = shownMode(base, ctx);
  const own = getOwn(ctx.declarations, ctx.modeGlobal)?.opposite;
  return { from, to: own ? own(from, base) : getOwn(SWAP, from) };
}

/**
 * The conditions `c` asks for, starting from `base` — the globals the story renders under before the comparison,
 * pins included. Resolved when a lens renders rather than when the comparison is chosen, so opposite mode keeps
 * showing the opposite after the lab's mode changes; a mode with no opposite leaves the story as it is. Given the
 * story's `schema`, its args are only those the story takes (`argsFor`).
 */
export function resolveComparison(
  c: ForgeComparison | null,
  base: StoryGlobals,
  ctx: ResolveContext,
  schema?: ConfigSchema<unknown> | null,
): ResolvedConditions {
  if (c === null) return { globals: base, args: NO_ARGS, dpr: null };
  if (c.kind === 'opposite-mode') {
    const { to } = oppositeMode(base, ctx);
    return { globals: to === undefined ? base : { ...base, [ctx.modeGlobal]: to }, args: NO_ARGS, dpr: null };
  }
  return {
    globals: c.globals ? { ...base, ...c.globals } : base,
    args: argsFor(c.args ?? NO_ARGS, schema),
    dpr: c.dpr ?? null,
  };
}

/** A global's value as the toolbar names it: "Theme: Ocean". */
function globalLabel(key: string, value: string, declarations: GlobalDeclarations): string {
  const declaration = getOwn(declarations, key);
  if (!declaration) return `${key}: ${value}`;
  const option = declaration.options.find((o) => o.value === value);
  return `${declaration.label}: ${option?.label ?? value}`;
}

/** Global `key` as the story sets it for itself, "mode=dark"; undefined where it leaves the global to the lab. */
export function declaredGlobal(storyGlobals: StoryGlobals | undefined, key: string): string | undefined {
  if (!storyGlobals || !Object.hasOwn(storyGlobals, key)) return undefined;
  return `${key}=${describeValue(getOwn(storyGlobals, key))}`;
}

/** What a lens's comparison is named against: the globals it resolves over, and whether the lens shows Pixels. */
export interface DescribeAgainst {
  base: StoryGlobals;
  ctx: ResolveContext;
  /** The globals the story declares for itself, which win over the comparison's. */
  storyGlobals?: StoryGlobals | undefined;
  /** False on a lens that shows no Pixels, where a DPR comparison changes nothing. */
  pixels?: boolean;
  /** The story's config schema, where known: an arg it has no place for is named as not applying. */
  schema?: ConfigSchema<unknown> | null | undefined;
}

/** `value` as a lens names it: a primitive as itself, anything else as JSON. */
export function describeValue(value: unknown): string {
  if (value === null || typeof value !== 'object') return String(value);
  try {
    return JSON.stringify(value) ?? 'Unserializable value';
  } catch {
    return 'Unserializable value';
  }
}

/**
 * How a lens names `c`: "Opposite mode", "Theme: Ocean", "Arg size = 3", "DPR 2×". Given what the lens renders
 * against, opposite mode says so when there is no opposite to show, a global the story declares for itself names the
 * story's value, which is what shows, and a DPR says it applies to Pixels only on a lens that shows none.
 */
export function describeComparison(c: ForgeComparison, declarations: GlobalDeclarations, against?: DescribeAgainst): string {
  const declared = (key: string) => declaredGlobal(against?.storyGlobals, key);
  if (c.kind === 'opposite-mode') {
    const pinned = against ? declared(against.ctx.modeGlobal) : undefined;
    if (pinned !== undefined) return `Opposite mode: the story declares ${pinned}`;
    const flip = against ? oppositeMode(against.base, against.ctx) : null;
    return flip && flip.to === undefined ? `Opposite mode: no opposite for '${flip.from}'` : 'Opposite mode';
  }
  const globals = Object.entries(c.globals ?? {}).map(([key, value]) => {
    const label = globalLabel(key, value, declarations);
    const pinned = declared(key);
    return pinned === undefined ? label : `${label} (the story declares ${pinned})`;
  });
  const stray = new Set(c.args && against?.schema ? strayArgs(c.args, against.schema) : []);
  const args = Object.entries(c.args ?? {}).map(([path, value]) => {
    const label = `Arg ${path} = ${describeValue(value)}`;
    return stray.has(path) ? `${label} (not in this story)` : label;
  });
  const dpr = c.dpr != null ? [`DPR ${clampCaptureDpr(c.dpr)}×${against?.pixels === false ? ' (Pixels only)' : ''}`] : [];
  return [...globals, ...args, ...dpr].join(', ') || 'As it is';
}

/**
 * How a lens over a trial names `c`: against that trial's own globals, pins included, as the lens renders it, the
 * globals its story declares for itself, the args its schema has no place for, and whether the lens shows Pixels.
 */
export function describeLens(
  c: ForgeComparison,
  lab: LabConditions,
  trial: { config: unknown; storyGlobals?: StoryGlobals | undefined; schema?: ConfigSchema<unknown> | null | undefined },
  pixels: boolean,
): string {
  const pins = (trial.config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY];
  const { storyGlobals, schema } = trial;
  const base = withStoryGlobals(effectiveGlobals(lab.labValues, pins, lab.declarations), storyGlobals);
  return describeComparison(c, lab.declarations, { base, ctx: resolveContextOf(lab), storyGlobals, pixels, schema });
}

/** `config` with each of `args` written at its path. */
export const withArgs = (config: unknown, args: Readonly<Record<string, unknown>>): unknown =>
  Object.entries(args).reduce((c, [path, value]) => withConfigValueAt(c, path, value), config);

/** The lab as a lens reads it when it renders: its globals, its mode, and the declarations behind them. */
export interface LabConditions {
  labValues: StoryGlobals;
  mode: LabMode;
  declarations: GlobalDeclarations;
  modeGlobal: string;
}

/** What resolving a comparison against `lab` reads, the OS color scheme included. */
export function resolveContextOf(lab: LabConditions): ResolveContext {
  const prefersDark = systemColorScheme() === 'dark';
  return { declarations: lab.declarations, modeGlobal: lab.modeGlobal, prefersDark, labMode: lab.mode };
}
