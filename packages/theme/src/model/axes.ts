import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** One value of an axis. `scheme` becomes `color-scheme` in that value's CSS blocks. */
export interface AxisValue {
  readonly scheme?: 'dark' | 'light';
}

/** One variant dimension of a theme, such as `mode` or `density`. `default` must name one of `values`. */
export interface AxisDef {
  readonly default: string;
  readonly values: Readonly<Record<string, AxisValue>>;
}

/** Key order is declaration order, which selectors and axis-choice keys follow. */
export type AxisDefs = Readonly<Record<string, AxisDef>>;

/** A partial choice of axis values, e.g. `{ mode: 'light' }`. */
export type AxisChoice = Readonly<Record<string, string>>;

/** `{ by: 'mode', dark: …, light: … }`: a value that differs per axis value. */
export interface ByAxis<T> {
  readonly by: string;
  readonly [axisValue: string]: Varying<T> | string;
}

/** A value that is either the same everywhere or chosen per axis value. */
export type Varying<T> = T | ByAxis<T>;

export type Picked<T> = { ok: true; value: T } | { ok: false; axis: string; value: string };

/** Attribute names `applyTheme` stamps beside the axes', which an axis of the same name would overwrite. */
const RESERVED_AXES = ['theme', 'variant'];

/**
 * The name an HTML element keeps `data-wzl-<attr>` under: HTML lowercases an attribute's name, and a selector
 * matches it whatever its case, so two axes whose names differ only by case are one attribute there.
 */
export const wzlAttrName = (attr: string): string => attr.toLowerCase();

/** Why `name` cannot name an axis, or undefined when it can. */
export function axisNameProblem(name: string): string | undefined {
  if (name === '__proto__') return '"__proto__" cannot name an axis';
  if (RESERVED_AXES.includes(wzlAttrName(name))) return `"${name}" is reserved and cannot name an axis: its data-wzl-${wzlAttrName(name)} attribute is the theme's own`;
  if (!/^[A-Za-z0-9_-]+$/.test(name)) return `"${name}" cannot name an axis: its data-wzl-* attribute takes only letters, digits, "-", and "_"`;
  return undefined;
}

/** Why `entry` cannot be an axis's value named `value`, or undefined when it can. */
export function axisValueProblem(value: string, entry: unknown): string | undefined {
  if (value === 'by') return '"by" is reserved and cannot name an axis value: a by-axis value\'s "by" key names its axis';
  if (!isPlainObject(entry)) return `axis value "${value}" must be an object`;
  if (entry.scheme !== undefined && entry.scheme !== 'dark' && entry.scheme !== 'light') {
    return `axis value "${value}" has scheme ${JSON.stringify(entry.scheme)}, which is neither "dark" nor "light"`;
  }
  return undefined;
}

/** Why the axes cannot be stamped together, or undefined: HTML lowercases an attribute's name, so names differing only by case share one. */
export function axisNamesProblem(axes: AxisDefs): string | undefined {
  const seen = new Map<string, string>();
  for (const name of Object.keys(axes)) {
    const other = seen.get(wzlAttrName(name));
    if (other !== undefined) return `axes "${other}" and "${name}" differ only by case, so both would be the data-wzl-${wzlAttrName(name)} attribute`;
    seen.set(wzlAttrName(name), name);
  }
  return undefined;
}

/** Why the axes' color schemes cannot be written, or undefined: only one axis may carry `scheme`. */
export function schemeAxesProblem(axes: AxisDefs): string | undefined {
  const carrying = Object.keys(axes).filter((a) => {
    const values: unknown = isPlainObject(axes[a]) ? axes[a].values : undefined;
    return isPlainObject(values) && Object.values(values).some((v) => isPlainObject(v) && v.scheme !== undefined);
  });
  return carrying.length > 1 ? `only one axis may carry a color scheme, but ${carrying.join(' and ')} do` : undefined;
}

/** Whether `v` is a {@link ByAxis} value. */
export function isByAxis(v: unknown): v is ByAxis<unknown> {
  return isPlainObject(v) && typeof v.by === 'string';
}

/** An axis's values, or none when it was loaded as something other than an axis. */
export const valuesOf = (def: AxisDef | null | undefined): Readonly<Record<string, unknown>> =>
  isPlainObject(def) && isPlainObject(def.values) ? def.values : {};

/** Every axis given a known value; anything missing or unknown takes its default. An axis loaded with a default that is not a string is left out. */
export function fullAxisChoice(axes: AxisDefs, selection: AxisChoice = {}): AxisChoice {
  const out: Record<string, string> = {};
  for (const [name, def] of Object.entries(axes)) {
    const v = getOwn(selection, name);
    if (v !== undefined && Object.hasOwn(valuesOf(def), v)) setOwn(out, name, v);
    else if (isPlainObject(def) && typeof def.default === 'string') setOwn(out, name, def.default);
  }
  return out;
}

/** A child's axes over its parent's: an axis both declare keeps both sets of values, the child's entries and default winning. */
export function mergeAxes(parent: AxisDefs, child: AxisDefs): AxisDefs {
  const out: Record<string, AxisDef> = { ...parent };
  for (const [name, def] of Object.entries(child)) {
    if (!isPlainObject(def)) setOwn(out, name, def);
    else setOwn(out, name, { ...def, values: { ...valuesOf(getOwn(parent, name)), ...valuesOf(def) } });
  }
  return out;
}

/** Every full combination of axis values, the first axis varying slowest. An axis loaded with no values has none. */
export function enumerateAxisChoices(axes: AxisDefs): AxisChoice[] {
  let out: Record<string, string>[] = [{}];
  for (const [name, def] of Object.entries(axes)) {
    out = out.flatMap((s) => Object.keys(valuesOf(def)).map((v) => ({ ...s, [name]: v })));
  }
  return out;
}

/**
 * Every selection `derive` can settle at, as {@link fullAxisChoice} settles one: each combination of axis values, an axis
 * with no values held at its default, and one with neither left out. Unlike {@link enumerateAxisChoices}, never empty.
 */
export function derivableAxisChoices(axes: AxisDefs): AxisChoice[] {
  const settled: Record<string, AxisDef> = {};
  for (const [name, def] of Object.entries(axes)) {
    if (Object.keys(valuesOf(def)).length > 0) setOwn(settled, name, def);
    else if (isPlainObject(def) && typeof def.default === 'string') setOwn(settled, name, { ...def, values: { [def.default]: {} } } as AxisDef);
  }
  return enumerateAxisChoices(settled);
}

/** The `color-scheme` an axis value writes: its own, or `normal` when a sibling value has one, so a nested
 *  scheme-less value resets it. A value the axis doesn't declare takes its default's, whose tokens it falls
 *  back to, rather than a blanket reset. */
export function axisScheme(axes: AxisDefs, axis: string, value: string): string | undefined {
  const def = getOwn(axes, axis);
  if (!def) return undefined;
  const values = valuesOf(def) as Readonly<Record<string, AxisValue | null | undefined>>;
  if (!Object.hasOwn(values, value)) {
    return value !== def.default && typeof def.default === 'string' ? axisScheme(axes, axis, def.default) : undefined;
  }
  return values[value]?.scheme ?? (Object.values(values).some((v) => v?.scheme) ? 'normal' : undefined);
}

/** A theme name or axis value as its `data-wzl-*` attribute holds it: NUL as U+FFFD, which is how CSS reads one, escaped or not. */
export function wzlValue(value: string): string {
  return value.replace(/\0/g, '\uFFFD');
}

/** The selector matching `data-wzl-<attr>` equal to `wzlValue(value)`, quoted so any theme name or axis value reads as itself. */
export function wzlAttr(attr: string, value: string): string {
  return `[data-wzl-${attr}='${wzlValue(value).replace(/[\\']/g, '\\$&').replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}']`;
}

/** `axis=value` as a selection key writes it, the value's `\\`, `,` and `=` escaped so no two selections share a key. */
export const axisKeyPart = (axis: string, value: string | undefined): string => `${axis}=${value?.replace(/[\\,=]/g, '\\$&')}`;

/** `mode=dark,density=compact`, axes in declaration order. */
export function axisChoiceKey(axes: AxisDefs, selection: AxisChoice): string {
  const full = fullAxisChoice(axes, selection);
  return Object.keys(axes).map((a) => axisKeyPart(a, getOwn(full, a))).join(',');
}

export function pick<T>(v: Varying<T>, selection: AxisChoice): Picked<T> {
  let cur: unknown = v;
  while (isByAxis(cur)) {
    const axis = cur.by;
    const value = getOwn(selection, axis);
    if (value === undefined || value === 'by' || !Object.hasOwn(cur, value)) return { ok: false, axis, value: value ?? '' };
    cur = cur[value];
  }
  return { ok: true, value: cur as T };
}

/** Every entry of a varying record that has a value for this selection, in record order. */
export function pickAll<T>(record: Readonly<Record<string, Varying<T>>>, selection: AxisChoice): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [name, v] of Object.entries(record)) {
    const picked = pick(v, selection);
    if (picked.ok) setOwn(out, name, picked.value);
  }
  return out;
}
