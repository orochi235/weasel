import { isConfigSegment } from '../configSegment';
import { type ConfigNode, type ConfigPredicate, type ConfigSchema, type ConfigShape, f, ObjectNode, UnionNode } from '@weasel-js/labkit/config';
import { isPlainObject } from '@weasel-js/core';
import { iconFromData } from '@weasel-js/ui/components/Icon';
import { sameKnob } from '../route/url';
import { getOwn, setOwn } from '@weasel-js/registry';
import { sentPart } from './portSafe';
import { isConfigArg } from './configArg';
import { isOmissionMark, markOf } from './unsentMark';
import { CHOICE_META, choiceLabel, type OptionChoice, restoreArg } from './choiceArgs';
import type { PrefValueBase } from '@weasel-js/prefs-schema';

/** An arg edited as JSON text: one with no control of its own. */
export type PrefJson = PrefValueBase<'json', unknown>;

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    json: PrefJson;
  }
}

/** Storybook's conditional control: shown only while an arg, or a global, meets the test. */
export type ArgCondition = ({ arg: string } | { global: string }) & {
  truthy?: boolean;
  exists?: boolean;
  eq?: unknown;
  neq?: unknown;
};

/**
 * Storybook's `SBType`, as far as forge reads it: the shape of an arg's value. A control is built from the parts of
 * an array, an object or a union, and a union of objects that each pin one field to a string is edited as a choice
 * of that string, with the chosen object's own fields under it.
 */
export type ArgShape =
  | { name: 'boolean' | 'string' | 'number' }
  | { name: 'enum'; value: readonly string[] }
  /** `min` and `max`, where given, are the fewest and the most items the array holds, as a tuple's type bounds them. */
  | { name: 'array'; value: ArgShape; min?: number; max?: number }
  | { name: 'object'; value: Readonly<Record<string, ArgShape>> }
  | { name: 'union'; value: readonly ArgShape[] };

/** A CSF `argTypes` entry, as far as forge reads it. */
export interface ArgType {
  name?: string;
  description?: string;
  type?: ArgShape;
  control?:
    | string
    | false
    | {
        type?: string;
        min?: number;
        max?: number;
        step?: number;
        /** forge's own: a qualified icon ref (`ui:variantSolid`) per option, drawn in place of its label. */
        icons?: Readonly<Record<string, string>>;
      };
  options?: readonly unknown[];
  table?: { disable?: boolean };
  if?: ArgCondition;
}

interface Leaf extends ConfigNode<unknown> {
  hidden(): Leaf;
  describe(description: string): Leaf;
  label(name: string): Leaf;
  showIf(predicate: ConfigPredicate): Leaf;
}

interface Control {
  type: string | undefined;
  min?: number;
  max?: number;
  step?: number;
  icons?: Readonly<Record<string, string>>;
}

function controlOf(argType: ArgType): Control | false {
  const { control } = argType;
  if (control === false) return false;
  if (typeof control === 'string') return { type: control };
  return { type: control?.type, min: control?.min, max: control?.max, step: control?.step, icons: control?.icons };
}

const SCALAR_SHAPES: ReadonlySet<string> = new Set(['boolean', 'string', 'enum']);

const CHOICE_CONTROLS: ReadonlySet<string | undefined> = new Set(['select', 'radio', 'inline-radio', undefined]);

const hasStringForm = (o: unknown): boolean =>
  o === null || o === undefined || ['string', 'number', 'boolean', 'bigint'].includes(typeof o);

/** `argType`'s options as a choice, each read as `String(option)`; null for none, or for options that have no string
 *  form or read alike, which no enum can tell apart. */
function optionChoice(argType: ArgType): OptionChoice | null {
  const opts = argType.options;
  if (!opts || opts.length === 0 || !opts.every(hasStringForm)) return null;
  const labels = opts.map(String);
  if (new Set(labels).size !== labels.length) return null;
  let escape = '~';
  while (labels.some((label) => label.startsWith(escape))) escape += '~';
  return { labels, values: opts, escape };
}

/** The choice each key's control offers, for every key whose argType draws its options as one. */
export function argChoices(argTypes: Readonly<Record<string, ArgType | undefined>>): Record<string, OptionChoice> {
  const out: Record<string, OptionChoice> = {};
  for (const [key, argType] of Object.entries(argTypes)) {
    const control = argType ? controlOf(argType) : false;
    const choice = control && CHOICE_CONTROLS.has(control.type) ? optionChoice(argType!) : null;
    if (choice) setOwn(out, key, choice);
  }
  return out;
}

function inferred(value: unknown): Leaf | null {
  switch (typeof value) {
    case 'number':
      return f.number(value);
    case 'boolean':
      return f.boolean(value);
    case 'string':
      return f.string(value);
    default:
      return Array.isArray(value) || isPlainObject(value) ? f.custom('json', value) : null;
  }
}

type ObjectShape = Extract<ArgShape, { name: 'object' }>;

/**
 * A union's members by the string each pins one field to, with that field: the one telling the most apart, of those
 * every member pins. A key holding a dot is no such field, since `f.union` reads its tag as a path.
 * Members pinning the same string are one variant, holding the fields of each.
 */
function variantsOf(members: readonly ArgShape[]): { tag: string; variants: Map<string, ObjectShape> } | null {
  const objects = members.filter((m): m is ObjectShape => m.name === 'object');
  if (objects.length !== members.length || objects.length === 0) return null;
  const pinned = (m: ObjectShape, key: string) => {
    const field = getOwn(m.value, key);
    return field?.name === 'enum' && field.value.length === 1 ? field.value[0] : undefined;
  };
  const candidates = Object.keys(objects[0]!.value).filter(isConfigSegment).flatMap((key) => {
    const values = new Set(objects.map((member) => pinned(member, key)));
    return values.has(undefined) || values.size < 2 ? [] : [{ key, count: values.size }];
  });
  const tag = candidates.sort((a, b) => b.count - a.count)[0]?.key;
  if (tag === undefined) return null;
  const variants = new Map<string, ObjectShape>();
  for (const member of objects) {
    const name = pinned(member, tag)!;
    const held = variants.get(name)?.value ?? {};
    const added = Object.entries(member.value).filter(([key]) => !Object.hasOwn(held, key));
    variants.set(name, { name: 'object', value: { ...held, ...Object.fromEntries(added) } });
  }
  return { tag, variants };
}

function fieldsOf(shape: ObjectShape, value: unknown, omit?: string): Record<string, Leaf> | null {
  const held = isPlainObject(value) ? value : {};
  const fields: Record<string, Leaf> = {};
  for (const [key, field] of Object.entries(shape.value)) {
    // A dotted key reads as a path, which f.object refuses: no control edits it.
    if (key === omit || !isConfigSegment(key)) continue;
    const leaf = shaped(field, getOwn(held, key));
    if (leaf) setOwn(fields, key, leaf);
  }
  return Object.keys(fields).length > 0 ? fields : null;
}

/** A leaf editing a value of `shape`, starting at `value`; null for a shape no control can edit. */
function shaped(shape: ArgShape, given: unknown): Leaf | null {
  const value = isOmissionMark(given) ? undefined : given;
  switch (shape.name) {
    case 'boolean':
      return f.boolean(value as boolean);
    case 'string':
      return f.string(value as string);
    case 'number':
      return f.number(value as number);
    case 'enum':
      return shape.value.length > 0 ? f.enum(value as string, shape.value) : null;
    case 'array': {
      const item = shaped(shape.value, undefined);
      if (!item) return null;
      const list = f.list(Array.isArray(value) ? value : [], item);
      const { min, max } = shape;
      return (min === undefined && max === undefined ? list : list.count(min, max)) as unknown as Leaf;
    }
    case 'object': {
      const fields = fieldsOf(shape, value);
      if (!fields) return null;
      const node = f.object(fields);
      return new ObjectNode(isPlainObject(value) ? value : node.default, node.annotations, node.options) as unknown as Leaf;
    }
    case 'union': {
      const union = variantsOf(shape.value);
      if (!union) return null;
      const { tag, variants } = union;
      const held = isPlainObject(value) ? getOwn(value, tag) : undefined;
      const nodes = Object.fromEntries(
        [...variants].map(([name, member]) => [name, f.object(fieldsOf(member, held === name ? value : undefined, tag) ?? {})]),
      );
      const node = f.union(tag, nodes);
      const marked = isPlainObject(value) && markOf(value) !== undefined;
      const start = (typeof held === 'string' && variants.has(held)) || (held === undefined && marked)
        ? value
        : node.default;
      return new UnionNode(start, node.annotations, node.options) as unknown as Leaf;
    }
    default:
      return null;
  }
}

/** A leaf for an object-valued arg: from its argType's shape where one is given and editable, else a JSON leaf. */
function structured(argType: ArgType, value: unknown): Leaf | null {
  return (argType.type ? shaped(argType.type, value) : null) ?? inferred(value);
}

/** A bound Storybook draws and labkit holds: finite, or left out. */
const usable = (bound: number | undefined): boolean => bound === undefined || Number.isFinite(bound);

/** The bounds of `control` labkit can hold: each one given finite, in order. Anything else Storybook draws
 *  unbounded, and labkit refuses. */
function boundsOf(control: Control): { min?: number; max?: number } {
  const { min, max } = control;
  if (!usable(min) || !usable(max) || (min !== undefined && max !== undefined && min > max)) return {};
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
}

/** Whether `control` gives both bounds, finite and in order. */
const hasRange = (control: Control): boolean => {
  const { min, max } = boundsOf(control);
  return min !== undefined && max !== undefined;
};

/** Warns when `control` names bounds that {@link boundsOf} drops, so a story's author learns why its control is
 *  unbounded. */
function warnUnusableBounds(key: string, control: Control): void {
  if (control.min === undefined && control.max === undefined) return;
  const { min, max } = boundsOf(control);
  if (min !== undefined || max !== undefined) return;
  console.warn(
    `forge: the "${key}" control's bounds (min ${String(control.min)}, max ${String(control.max)}) are not ` +
      'finite and in order, so it is drawn unbounded',
  );
}

function bounded(node: ReturnType<typeof f.number>, control: Control) {
  const { min, max } = boundsOf(control);
  let out = node;
  if (min !== undefined && max !== undefined) out = out.range(min, max);
  else if (min !== undefined) out = out.min(min);
  else if (max !== undefined) out = out.max(max);
  if (control.step !== undefined) out = out.step(control.step);
  return out;
}

function controlled(control: Control, key: string, argType: ArgType, has: boolean, value: unknown): Leaf | null {
  // Storybook passes an argTypes-only key as undefined, so the component's own default applies.
  const def = <T>() => (has ? value : undefined) as T;
  switch (control.type) {
    case 'number': {
      const node = bounded(f.number(def()), control);
      return hasRange(control) ? node.input() : node;
    }
    case 'range':
    case 'slider':
      return has || hasRange(control) ? bounded(f.number(def()), control).slider() : null;
    case 'boolean':
      return f.boolean(def());
    case 'switch':
      return f.boolean(def()).switch();
    case 'text':
      return f.string(def());
    case 'textarea':
      return f.string(def()).textarea();
    case 'color':
      return f.color(def());
    case 'select':
    case 'radio':
    case 'inline-radio':
    case undefined: {
      const choice = optionChoice(argType);
      if (!choice) {
        if (argType.options && argType.options.length > 0) {
          console.warn(
            `forge: the "${key}" control's options are not each a string, number, boolean, null or undefined that ` +
              'reads apart from the rest, so it is not drawn as a choice',
          );
        }
        // Storybook infers a typeless control's type from the arg, keeping the bounds the control object gives.
        if (control.type === undefined && (argType.type?.name === 'number' || (has && typeof value === 'number'))) {
          return controlled({ ...control, type: 'number' }, key, argType, has, value);
        }
        if (has) return structured(argType, value);
        // With no arg, only a scalar shape infers a leaf: an object one, like `control: 'object'`, needs a value to edit.
        const scalar = control.type === undefined && argType.type && SCALAR_SHAPES.has(argType.type.name);
        return scalar ? shaped(argType.type!, undefined) : null;
      }
      const { icons } = control;
      const enumNode = f.enum(
        (has ? choiceLabel(choice, def()) : undefined) as string,
        icons ? choice.labels.map((value) => {
          const ref = iconFromData(getOwn(icons, value));
          return { value, label: value, ...(ref ? { icon: ref } : {}) };
        }) : choice.labels,
      );
      // The decoding rides the leaf as plain data, so Get Info prints the values the story receives, framed or not.
      const node = enumNode.meta({ [CHOICE_META]: { labels: choice.labels, values: choice.values, escape: choice.escape } });
      return control.type === 'radio' || control.type === 'inline-radio' ? node.radio() : node;
    }
    case 'object':
      return has ? (argType.type ? shaped(argType.type, value) : null) ?? f.custom('json', value) : null;
    default:
      return has ? inferred(value) : null;
  }
}

/** Reads one arg as the story sees it under `config`: config's value, as the option it stands for, or the story's own
 *  arg where config holds none — an arg with no control included. */
type ArgReader = (config: Record<string, unknown>, arg: string, trialId: string | null) => unknown;

function conditionOf(condition: ArgCondition, read: ArgReader, readGlobal?: ArgReader): ConfigPredicate {
  return (config, asker) => {
    const trialId = asker?.trialId ?? null;
    const value = 'arg' in condition
      ? read(config, condition.arg, trialId)
      : readGlobal?.(config, condition.global, trialId);
    if (condition.exists !== undefined) return (value !== undefined) === condition.exists;
    // As Storybook's `testValue`: an `eq` or `neq` given as `undefined` is no test at all. The render tells an own
    // `undefined` field from an absent one, so these do too.
    if (condition.eq !== undefined) return sameKnob(value, condition.eq, true);
    if (condition.neq !== undefined) return !sameKnob(value, condition.neq, true);
    return Boolean(value) === (condition.truthy ?? true);
  };
}

/** `parameters.controls.matchers`: arg names that pick a control when the arg's argType names none. */
export interface ControlMatchers {
  color?: RegExp;
  /** labkit has no date leaf, so a date match keeps the leaf its value infers. */
  date?: RegExp;
}

/** Storybook's rule: a string arg with no control or options whose name matches `color` gets a color picker. */
function matched(key: string, value: unknown, argType: ArgType | undefined, matchers: ControlMatchers): Leaf | null {
  if (typeof value !== 'string' || argType?.control !== undefined || (argType?.options?.length ?? 0) > 0) return null;
  const color = matchers.color;
  return color && new RegExp(color.source, color.flags).test(key) ? f.color(value) : null;
}

/**
 * A labkit schema for a CSF story's args, refined by its `argTypes`. `local` gives the args the story holds in its frame
 * over `config` in a trial (`null` outside a lab), which an `if` reads first, as the render does.
 */
export function argsToSchema(
  args: Readonly<Record<string, unknown>>,
  argTypes: Readonly<Record<string, ArgType | undefined>>,
  matchers: ControlMatchers = {},
  local?: (config: Record<string, unknown>, trialId: string | null) => Readonly<Record<string, unknown>>,
  readGlobal?: ArgReader,
  visibility?: (key: string) => ConfigPredicate | undefined,
): ConfigSchema<unknown> {
  const nodes: Record<string, Leaf> = {};
  const choices = argChoices(argTypes);
  const read: ArgReader = (config, arg, trialId) => {
    const own = local?.(config, trialId);
    if (own && Object.hasOwn(own, arg)) return getOwn(own, arg);
    const held = getOwn(config, arg);
    const original = getOwn(args, arg);
    if (held === undefined) return original;
    return restoreArg(held, getOwn(choices, arg), original);
  };
  for (const key of new Set([...Object.keys(args), ...Object.keys(argTypes)])) {
    if (!isConfigArg(key)) continue;
    const hasArg = Object.hasOwn(args, key);
    // A control carries only what crosses the port; the frame puts the rest back from `args` (`withUnsent`).
    const part = hasArg ? sentPart(getOwn(args, key)) : null;
    if (hasArg && !part && !getOwn(choices, key)) continue;
    const has = hasArg && part !== null;
    const value = part?.value;
    const argType = getOwn(argTypes, key);
    const control = argType ? controlOf(argType) : false;
    if (control) warnUnusableBounds(key, control);

    let node: Leaf | null =
      (has ? matched(key, value, argType, matchers) : null) ??
      (control ? controlled(control, key, argType ?? {}, has, value) : has ? inferred(value) : null);
    if (!node) continue;
    if (argType && (argType.control === false || argType.table?.disable)) node = node.hidden();
    if (argType?.description) node = node.describe(argType.description);
    if (argType?.name) node = node.label(argType.name);
    const shownWhen = argType?.if ? conditionOf(argType.if, read, readGlobal) : null;
    const visible = visibility?.(key);
    if (visible) node = node.showIf((config, asker) =>
      visible(config, asker) && (shownWhen?.(config, asker) ?? true),
    );
    else if (shownWhen) node = node.showIf(shownWhen);
    setOwn(nodes, key, node);
  }
  return f.schema(nodes as ConfigShape);
}
