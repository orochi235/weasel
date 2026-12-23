import { isPlainObject, setOwn, getOwn } from '@weasel-js/registry';
import { axisNameProblem, axisNamesProblem, axisValueProblem, mergeAxes, schemeAxesProblem, type AxisDef, type AxisDefs, type AxisChoice, type Varying } from './axes';
import { isSerializableColorList, type SerializableColorList } from './colorListItems';
import { checkAliasGroups } from './dtcg/aliasGroups';
import { AXES_EXT, overrideKey, RAMPS_EXT, TINTS_EXT, type DtcgAxesExtension } from './dtcg/axesExtension';
import { flattenTokens } from './dtcg/flatten';
import type { FlatTokens, RawToken } from './dtcg/types';
import { themeAxes } from './resolveTheme';
import { weaselTheme, type Theme } from './theme';

/** What `fromDtcg` reads: a `toDtcg` export, or a document shaped like one. */
export interface DtcgDocument {
  name?: unknown;
  defaultMode?: unknown;
  extends?: Theme | null;
  primitives?: Record<string, unknown>;
  modes?: Record<string, Record<string, unknown>>;
  $extensions?: Record<string, unknown>;
}

interface Layer {
  readonly primitives: FlatTokens;
  readonly modes: Record<string, FlatTokens>;
}

const isRecord = isPlainObject;

type LayerSource = { primitives?: unknown; modes?: unknown };

const groupsIn = (src: LayerSource) => [src.primitives, ...(isRecord(src.modes) ? Object.values(src.modes) : [])].filter(isRecord);

function readLayer(src: LayerSource): Layer {
  const modes = isRecord(src.modes) ? src.modes : {};
  return {
    primitives: flattenTokens(isRecord(src.primitives) ? src.primitives : {}),
    modes: Object.fromEntries(Object.entries(modes).map(([m, g]) => [m, flattenTokens(isRecord(g) ? g : {})])),
  };
}

function readAxesExtension(raw: unknown): DtcgAxesExtension | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw) || !isRecord(raw.axes)) throw new Error(`DTCG "$extensions.${AXES_EXT}" needs an "axes" object`);
  for (const [name, def] of Object.entries(raw.axes)) {
    const ok = isRecord(def) && typeof def.default === 'string' && isRecord(def.values) && Object.values(def.values).every(isRecord);
    if (!ok) throw new Error(`DTCG "$extensions.${AXES_EXT}" axis "${name}" needs a string "default" and an object of "values"`);
    const problem = axisNameProblem(name);
    if (problem) throw new Error(`DTCG "$extensions.${AXES_EXT}": ${problem}`);
    for (const [value, entry] of Object.entries(def.values as Record<string, unknown>)) {
      const bad = axisValueProblem(value, entry);
      if (bad) throw new Error(`DTCG "$extensions.${AXES_EXT}" axis "${name}": ${bad}`);
    }
  }
  const varies = isRecord(raw.varies) ? raw.varies : {};
  for (const [name, axes] of Object.entries(varies)) {
    if (!Array.isArray(axes) || !axes.every((a) => typeof a === 'string')) {
      throw new Error(`DTCG "$extensions.${AXES_EXT}" varies "${name}" needs a list of axis names`);
    }
  }
  const overrides = isRecord(raw.overrides) ? raw.overrides : {};
  for (const [key, layer] of Object.entries(overrides)) {
    if (!isRecord(layer)) throw new Error(`DTCG "$extensions.${AXES_EXT}" override "${key}" needs an object of "primitives" and "modes"`);
  }
  return {
    axes: raw.axes as AxisDefs,
    varies: varies as DtcgAxesExtension['varies'],
    overrides: overrides as DtcgAxesExtension['overrides'],
  };
}

function readRamps(raw: unknown): Record<string, readonly string[]> | undefined {
  if (raw === undefined) return undefined;
  const ok = isRecord(raw) && Object.values(raw).every((steps) => Array.isArray(steps) && steps.every((s) => typeof s === 'string'));
  if (!ok) throw new Error(`DTCG "$extensions.${RAMPS_EXT}" needs ramp names mapped to lists of step names`);
  return raw as Record<string, readonly string[]>;
}

function readTints(raw: unknown): SerializableColorList | undefined {
  if (raw === undefined) return undefined;
  if (!isSerializableColorList(raw)) {
    throw new Error(`DTCG "$extensions.${TINTS_EXT}" needs a list of colors and refs, a { ramp } or a { generate: { count } }`);
  }
  return raw;
}

/** The document's mode axis: every mode it declares or has a group for. Undefined when that is none. */
function readModeAxis(doc: DtcgDocument, declared: AxisDef | undefined, inherited: AxisDef | undefined, groupModes: readonly string[]): AxisDef | undefined {
  const modes = [...new Set([...groupModes, ...Object.keys(declared?.values ?? {})])];
  if (modes.length === 0) return undefined;
  const own = inherited && modes.includes(inherited.default) ? inherited.default : modes.includes('dark') ? 'dark' : modes[0]!;
  return {
    default: typeof doc.defaultMode === 'string' ? doc.defaultMode : (declared?.default ?? own),
    values: Object.fromEntries(modes.map((m) => [m, getOwn(declared?.values, m) ?? getOwn(inherited?.values, m) ?? {}])),
  };
}

/** The axes the document declares, and `all` of them once merged over the base theme's. */
function readAxes(doc: DtcgDocument, base: Theme | null, ext: DtcgAxesExtension | undefined, groupModes: readonly string[]): { axes: AxisDefs; all: AxisDefs } {
  for (const m of groupModes) {
    const bad = axisValueProblem(m, {});
    if (bad) throw new Error(`DTCG document "${doc.name}" mode: ${bad}`);
  }
  const inherited = base ? themeAxes(base) : {};
  const mode = readModeAxis(doc, ext?.axes.mode, inherited.mode, groupModes);
  const axes: Record<string, AxisDef> = {};
  for (const [name, def] of Object.entries(ext?.axes ?? {})) {
    if (name !== 'mode') setOwn(axes, name, def);
    else if (mode) axes.mode = mode;
  }
  if (mode) axes.mode ??= mode;
  const all = mergeAxes(inherited, axes);
  for (const [name, def] of Object.entries(axes)) {
    if (!Object.hasOwn(getOwn(all, name)?.values ?? {}, def.default)) {
      throw new Error(`DTCG document "${doc.name}": axis "${name}" defaults to "${def.default}", which is not one of its values`);
    }
  }
  const problem = axisNamesProblem(all) ?? schemeAxesProblem(all);
  if (problem) throw new Error(`DTCG document "${doc.name}": ${problem}`);
  return { axes, all };
}

/**
 * Build a `Theme` from a DTCG document — the interchange path, for tokens
 * exported by a design tool rather than authored in TS. A token a mode leaves
 * out takes the document's primitive of the same name, or else the base theme's.
 * Axes besides mode come from `$extensions["com.weasel.axes"]`, the encoding
 * `toDtcg` writes; a document without it loads with mode as its only axis.
 * Ramps and tints come from `com.weasel.ramps` and `com.weasel.tints`.
 * Throws on an alias naming a group its target is not in.
 */
export function fromDtcg(doc: DtcgDocument): Theme {
  if (!isRecord(doc as unknown) || typeof doc.name !== 'string' || doc.name === '') {
    throw new Error('DTCG document needs a string "name"');
  }
  const base = doc.extends === undefined ? weaselTheme : doc.extends;
  const ext = readAxesExtension(doc.$extensions?.[AXES_EXT]);
  const plain = readLayer(doc);
  const overrides = Object.fromEntries(Object.entries(ext?.overrides ?? {}).map(([k, l]) => [k, readLayer(l)]));
  checkAliasGroups([doc, ...Object.values(ext?.overrides ?? {})].flatMap(groupsIn), base);
  const groupModes = [...new Set([plain, ...Object.values(overrides)].flatMap((l) => Object.keys(l.modes)))];
  const { axes, all } = readAxes(doc, base, ext, groupModes);
  const modes = Object.keys(all.mode?.values ?? {});

  /** A token's value within one layer: varying by mode if any mode names it. */
  const tokenIn = (layer: Layer, name: string): Varying<RawToken> | undefined => {
    if (!modes.some((m) => getOwn(getOwn(layer.modes, m), name))) return getOwn(layer.primitives, name);
    const branch: Record<string, unknown> = { by: 'mode' };
    for (const m of modes) {
      const t = getOwn(getOwn(layer.modes, m), name) ?? getOwn(layer.primitives, name);
      if (t) setOwn(branch, m, t);
    }
    return branch as Varying<RawToken>;
  };

  /** Rebuild a token's tree over the axes it varies by, one override layer per leaf. */
  const nest = (name: string, vary: readonly string[], combo: AxisChoice): Varying<RawToken> | undefined => {
    if (vary.length === 0) {
      const key = overrideKey(all, combo);
      const layer = key === '' ? plain : getOwn(overrides, key);
      return layer && tokenIn(layer, name);
    }
    const [axis, ...rest] = vary;
    const out: Record<string, unknown> = { by: axis };
    let any = false;
    for (const value of Object.keys(getOwn(all, axis)?.values ?? {})) {
      const v = nest(name, rest, { ...combo, [axis]: value });
      if (v !== undefined) {
        setOwn(out, value, v);
        any = true;
      }
    }
    return any ? (out as Varying<RawToken>) : undefined;
  };

  const tokens: Record<string, Varying<RawToken>> = {};
  const names = new Set([...Object.keys(plain.primitives), ...groupModes.flatMap((m) => Object.keys(getOwn(plain.modes, m) ?? {}))]);
  for (const name of Object.keys(ext?.varies ?? {})) names.add(name);
  for (const name of names) {
    const vary = (getOwn(ext?.varies, name) ?? []).filter((a) => Object.hasOwn(all, a));
    const v = vary.length > 0 ? nest(name, vary, {}) : tokenIn(plain, name);
    if (v !== undefined) setOwn(tokens, name, v);
  }

  const ramps = readRamps(doc.$extensions?.[RAMPS_EXT]);
  const tints = readTints(doc.$extensions?.[TINTS_EXT]);
  return { name: doc.name, extends: base, axes, tokens, ...(ramps ? { ramps } : {}), ...(tints !== undefined ? { tints } : {}) };
}
