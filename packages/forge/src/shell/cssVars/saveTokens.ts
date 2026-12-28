import { isPlainObject } from '@weasel-js/core';
import { type AxisDefs, isByAxis, type AxisChoice, type ThemeDefinition, TOKEN_MANIFEST, tokenValueFromText } from '@weasel-js/theme';
import { axisDependencies, type Lookup, mergeChain, readsToken } from '@weasel-js/theme/engine';
import { getOwn, setOwn } from '@weasel-js/registry';
import { EditError, type Holder, ownAt, type ScaleEditResult, type Slot } from './saveScales';
import { TOKEN_PREFIX } from './trialTheme';

/** The layers a token's value can be written out in, in the order the definition resolves a name. */
const LAYERS = ['pins', 'semantics', 'components'] as const;

/** Whether `entry` is something the theme works out rather than a value written out. */
function derived(entry: unknown): boolean {
  const value = isPlainObject(entry) ? entry.value : entry;
  if (isPlainObject(entry) && (value === undefined || entry.alpha !== undefined)) return true;
  if (typeof value === 'string' || Array.isArray(value)) return readsToken(value);
  return typeof value !== 'number';
}

/** The DTCG type an entry or any of its axis branches declares. */
function declaredType(entry: unknown): string | undefined {
  if (isByAxis(entry)) {
    for (const [key, branch] of Object.entries(entry)) {
      const type = key === 'by' ? undefined : declaredType(branch);
      if (type !== undefined) return type;
    }
    return undefined;
  }
  return isPlainObject(entry) && typeof entry.type === 'string' ? entry.type : undefined;
}

const MANIFEST_TYPES = new Map(TOKEN_MANIFEST.map((row) => [row.name, row.type]));

/** `token`'s DTCG type, as a layer of `merged` declares it, else as the default theme's manifest does. */
function tokenType(merged: ThemeDefinition, token: string): string | undefined {
  for (const layer of LAYERS) {
    const type = declaredType(getOwn((merged[layer] ?? {}) as Holder, token));
    if (type !== undefined) return type;
  }
  return MANIFEST_TYPES.get(`${TOKEN_PREFIX}${token}`);
}

/** The axis value `selection` reads for `axis`. Throws when it does not say. */
function picked(selection: AxisChoice, axis: string, where: string): string {
  const value = getOwn(selection, axis);
  if (value === undefined || value === 'by') {
    throw new EditError(`${where} differs by ${axis}, and which ${axis} this trial shows is not known`);
  }
  return value;
}

/** `holder[key]` through its per-axis branches; undefined where an entry leaves the selection out, so it writes nothing there. */
function branchAt(holder: Holder, key: string, where: string, selection: AxisChoice): Slot | undefined {
  let slot: Slot = { holder, key, where };
  for (let value = ownAt(holder, key); isByAxis(value); value = ownAt(slot.holder, slot.key)) {
    const at = picked(selection, value.by, slot.where);
    if (!Object.hasOwn(value, at)) return undefined;
    slot = { holder: value as unknown as Holder, key: at, where: `${slot.where}.${at}` };
  }
  return slot;
}

/** The place `definition` writes `token`'s value out for `selection`, or null when the theme derives it there. */
function writtenSlot(definition: ThemeDefinition, token: string, selection: AxisChoice): Slot | null {
  for (const layer of LAYERS) {
    const entries = definition[layer] as Holder | undefined;
    if (!entries || !Object.hasOwn(entries, token)) continue;
    const slot = branchAt(entries, token, `${layer}.${token}`, selection);
    if (slot === undefined) continue;
    return derived(ownAt(slot.holder, slot.key)) ? null : slot;
  }
  return null;
}

/** A definition being written into, and what its theme's values are read through. */
interface Target {
  readonly root: ThemeDefinition;
  /** `root` with everything it extends folded in, as it was before the writes. */
  readonly merged: ThemeDefinition;
  readonly lookup: Lookup | undefined;
}

/** A copy of `definition` to write into. */
function targetOf(definition: ThemeDefinition, lookup: Lookup | undefined): Target {
  return { root: structuredClone(definition), merged: mergeChain(definition, lookup), lookup };
}

/** The axes `token`'s value can change with, its own pin's and those of what is under it, inherited or derived. */
function dependentAxes({ root: definition, merged, lookup }: Target, token: string): string[] {
  const { [token]: _pin, ...pins } = definition.pins ?? {};
  const axes = new Set([
    ...(getOwn(axisDependencies(definition, lookup), token)?.all ?? []),
    ...(getOwn(axisDependencies({ ...definition, pins }, lookup), token)?.all ?? []),
  ]);
  return Object.keys(merged.axes ?? {}).filter((axis) => axes.has(axis));
}

/**
 * A written-out pin value in place of `old`, keeping its type and description and dropping what derived it. `text` is
 * stored in the shape the token's type stores: a list for a font stack or a curve, a number for a number.
 */
function literal(old: unknown, text: string, type: string | undefined): unknown {
  if (!isPlainObject(old)) return tokenValueFromText(type, text, old);
  const { alpha: _alpha, value: previous, ...kept } = old;
  return { ...kept, value: tokenValueFromText(typeof old.type === 'string' ? old.type : type, text, previous) };
}

/**
 * `entry`, a pin or nothing, made to give `value` wherever the axes the token varies on read as `selection` does,
 * and what it gave before everywhere else. A pin branch it leaves out keeps overriding nothing, and reads as the
 * inherited pin's does.
 */
function pinOver(entry: unknown, axes: readonly string[], selection: AxisChoice, value: string, type: string | undefined, defs: AxisDefs, where: string): unknown {
  if (isByAxis(entry)) {
    const at = picked(selection, entry.by, where);
    const rest = axes.filter((axis) => axis !== entry.by);
    return { ...entry, [at]: pinOver(getOwn(entry, at), rest, selection, value, type, defs, `${where}.${at}`) };
  }
  const [axis, ...rest] = axes;
  if (axis === undefined) return literal(entry, value, type);
  const at = picked(selection, axis, where);
  const others = entry === undefined ? [] : Object.keys(getOwn(defs, axis)?.values ?? {}).filter((v) => v !== at);
  return {
    by: axis,
    ...Object.fromEntries(others.map((v) => [v, entry])),
    [at]: pinOver(entry, rest, selection, value, type, defs, `${where}.${at}`),
  };
}

/**
 * `entry`, a pin, with what overrides the token taken out wherever the axes the token varies on read as `selection`
 * does, and kept everywhere else. Undefined when nothing of it is left.
 */
function unpinned(entry: unknown, axes: readonly string[], selection: AxisChoice, defs: AxisDefs, where: string): unknown {
  if (entry === undefined) return undefined;
  let branches: Holder;
  let axis: string;
  if (isByAxis(entry)) {
    axis = entry.by;
    branches = entry as unknown as Holder;
  } else {
    const next = axes[0];
    if (next === undefined) return undefined;
    axis = next;
    branches = Object.fromEntries(Object.keys(getOwn(defs, axis)?.values ?? {}).map((value) => [value, entry]));
  }
  const at = picked(selection, axis, where);
  const rest = axes.filter((other) => other !== axis);
  const left = unpinned(ownAt(branches, at), rest, selection, defs, `${where}.${at}`);
  const kept = Object.entries(branches).flatMap(([key, value]) => {
    if (key === 'by') return [];
    if (key !== at) return [[key, value] as const];
    return left === undefined ? [] : [[key, left] as const];
  });
  return kept.length === 0 ? undefined : { by: axis, ...Object.fromEntries(kept) };
}

/**
 * `definition` without the pins that override `tokens` at `selection`, so the theme derives each of them there again.
 * A pin's values for other axis values stay. `lookup` finds what `definition` extends.
 */
export function unpinTokens(definition: ThemeDefinition, tokens: readonly string[], selection: AxisChoice, lookup?: Lookup): ScaleEditResult {
  const target = targetOf(definition, lookup);
  const { root, merged } = target;
  return attempt(root, () => {
    const pins = root.pins as Holder | undefined;
    for (const token of tokens) {
      if (!pins || !Object.hasOwn(pins, token)) continue;
      const left = unpinned(ownAt(pins, token), dependentAxes(target, token), selection, merged.axes ?? {}, `pins.${token}`);
      if (left === undefined) delete pins[token];
      else setOwn(pins, token, left);
    }
  });
}

/** `root` once `write` has changed it, or why it could not. */
function attempt(root: ThemeDefinition, write: () => void): ScaleEditResult {
  try {
    write();
  } catch (e) {
    if (e instanceof EditError) return { ok: false, message: `Cannot save: ${e.message}.` };
    throw e;
  }
  return { ok: true, definition: root };
}

/** Writes one edit into `target`'s root, which it mutates. */
function writeEdit(target: Target, token: string, value: string, selection: AxisChoice): void {
  const { root, merged, lookup } = target;
  if (!Object.hasOwn(axisDependencies(root, lookup), token)) throw new EditError(`the theme defines no token "${token}"`);
  const type = tokenType(merged, token);
  const slot = writtenSlot(root, token, selection);
  if (slot) {
    const entry = ownAt(slot.holder, slot.key);
    const own = isPlainObject(entry) && typeof entry.type === 'string' ? entry.type : type;
    const stored = tokenValueFromText(own, value, isPlainObject(entry) ? entry.value : entry);
    setOwn(slot.holder, String(slot.key), isPlainObject(entry) ? { ...entry, value: stored } : stored);
    return;
  }
  const pins = ((root as { pins?: Holder }).pins ??= {});
  setOwn(pins, token, pinOver(ownAt(pins, token), dependentAxes(target, token), selection, value, type, merged.axes ?? {}, `pins.${token}`));
}

/**
 * `definition` with each edited token saved for `selection`. `edits` is keyed by token name, without the `--wzl-`
 * prefix, and holds each value as text, which is stored in the shape the token's type stores. A value the definition writes out (a pin, a component or a literal semantic) is replaced in the branch the
 * selection reads. A token the theme derives gets a pin instead, over only the axis values that select the edited
 * value, so the derivation still gives every other token, and this one everywhere else. A token it inherits, which
 * `lookup` finds, is pinned the same way in `definition` itself, never written into the theme it comes from.
 */
export function applyTokenEdits(
  definition: ThemeDefinition,
  edits: Readonly<Record<string, string>>,
  selection: AxisChoice,
  lookup?: Lookup,
): ScaleEditResult {
  const target = targetOf(definition, lookup);
  return attempt(target.root, () => {
    for (const [token, value] of Object.entries(edits)) writeEdit(target, token, value, selection);
  });
}
