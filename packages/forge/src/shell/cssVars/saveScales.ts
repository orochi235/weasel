import type { TokenScaleRule } from '@weasel-js/labkit';
import { isByAxis, type AxisDefs, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { StoryGlobals } from '../../protocol/messages';

/** A scale as the panel left it: what a save writes into the definition. */
export interface ScaleEdit {
  readonly base: number;
  readonly rule: TokenScaleRule;
}

export type ScaleEditResult =
  | { readonly ok: true; readonly definition: ThemeDefinition }
  | { readonly ok: false; readonly message: string };

export type Holder = Record<string | number, unknown>;

export interface Slot {
  readonly holder: Holder;
  readonly key: string | number;
  /** Where the slot is, for a message: `scales.font-size.base`, `seeds.ui-base.compact`. */
  readonly where: string;
}

const SEED_REF = /^\{seeds\.([^}]+)\}$/;
const RULE_KEYS = { factors: 'factors', ratio: 'ratio', step: 'step' } as const;

/**
 * The axis values a trial renders under, from the workshop's globals: a global named for an axis picks its value; an
 * axis no global names renders at its default. A global holding something the axis does not offer (`mode: 'auto'`)
 * leaves that axis out, because which value it resolved to is not known here.
 */
export function selectionFor(axes: AxisDefs, globals: StoryGlobals): AxisChoice {
  const out: Record<string, string> = {};
  for (const [axis, def] of Object.entries(axes)) {
    const value = getOwn(globals, axis);
    if (value === undefined) setOwn(out, axis, def.default);
    else if (typeof value === 'string' && Object.hasOwn(def.values, value)) setOwn(out, axis, value);
  }
  return out;
}

export class EditError extends Error {}

/** `holder`'s own entry at `key`, or undefined: a theme names its tokens and seeds, so `toString` is one of them. */
export const ownAt = (holder: Holder, key: string | number): unknown => (Object.hasOwn(holder, key) ? holder[key] : undefined);

/** `holder[key]` followed through its per-axis branches to the one `selection` reads. */
export function requireBranch(holder: Holder, key: string | number, where: string, selection: AxisChoice): Slot {
  let slot: Slot = { holder, key, where };
  for (let value = ownAt(holder, key); isByAxis(value); value = ownAt(slot.holder, slot.key)) {
    const axis = value.by;
    const picked = getOwn(selection, axis);
    if (picked === undefined || picked === 'by' || !Object.hasOwn(value, picked)) {
      throw new EditError(`${slot.where} differs by ${axis}, and which ${axis} this trial shows is not known`);
    }
    slot = { holder: value as unknown as Holder, key: picked, where: `${slot.where}.${picked}` };
  }
  return slot;
}

/** Follows a param through its per-axis branches and `{seeds.name}` references to the number that defines it. */
function requireSlot(root: ThemeDefinition, holder: Holder, key: string | number, where: string, selection: AxisChoice, depth = 0): Slot {
  if (depth > 16) throw new EditError(`${where} references itself`);
  const slot = requireBranch(holder, key, where, selection);
  const { holder: h, key: k, where: w } = slot;
  const value = ownAt(h, k);
  if (typeof value === 'number') return slot;
  if (typeof value === 'string') {
    const ref = SEED_REF.exec(value);
    if (!ref) throw new EditError(`${w} is "${value}", which is not a number or a seed`);
    const name = ref[1]!;
    const seeds = root.seeds as Holder | undefined;
    if (!seeds || !Object.hasOwn(seeds, name)) throw new EditError(`${w} names the seed "${name}", which this theme inherits rather than defines`);
    return requireSlot(root, seeds, name, `seeds.${name}`, selection, depth + 1);
  }
  throw new EditError(`${w} is not a number`);
}

/** The axis the param at `holder[key]` first branches on, itself or through the seeds it names; undefined where one value serves every axis. */
function branchingAxis(root: ThemeDefinition, holder: Holder, key: string | number, depth = 0): string | undefined {
  const value = ownAt(holder, key);
  if (isByAxis(value)) return value.by;
  const seed = typeof value === 'string' ? SEED_REF.exec(value)?.[1] : undefined;
  return seed === undefined || depth > 16 ? undefined : branchingAxis(root, (root.seeds ?? {}) as Holder, seed, depth + 1);
}

/** The factor list the selection reads, through any per-axis branches. */
function requireFactors(holder: Holder, where: string, selection: AxisChoice): { list: Holder; where: string } {
  const slot = requireBranch(holder, 'factors', `${where}.factors`, selection);
  const value = ownAt(slot.holder, slot.key);
  if (!Array.isArray(value)) throw new EditError(`${slot.where} is not a list`);
  return { list: value as unknown as Holder, where: slot.where };
}

const kindOf = (scale: Holder): TokenScaleRule['kind'] | null =>
  scale.factors !== undefined ? 'factors' : scale.ratio !== undefined ? 'ratio' : scale.step !== undefined ? 'step' : null;

const plainLiteral = (value: unknown): boolean =>
  typeof value === 'number' || (Array.isArray(value) && value.every((v) => typeof v === 'number'));

/**
 * The base and rule `definition` gives the scale `name` at `selection`, through its branches and seeds; undefined where
 * it does not say, as with an axis value that is not known.
 */
export function scaleAt(definition: ThemeDefinition, name: string, selection: AxisChoice): ScaleEdit | undefined {
  const scale = getOwn(definition.scales, name) as Holder | undefined;
  const kind = scale && kindOf(scale);
  if (!scale || !kind) return undefined;
  const where = `scales.${name}`;
  const numberAt = (holder: Holder, key: string | number, at: string): number => {
    const slot = requireSlot(definition, holder, key, at, selection);
    return ownAt(slot.holder, slot.key) as number;
  };
  try {
    const base = numberAt(scale, 'base', `${where}.base`);
    if (kind === 'ratio') return { base, rule: { kind, ratio: numberAt(scale, 'ratio', `${where}.ratio`) } };
    if (kind === 'step') return { base, rule: { kind, step: numberAt(scale, 'step', `${where}.step`) } };
    const { list, where: at } = requireFactors(scale, where, selection);
    return { base, rule: { kind, factors: Array.from(list as unknown as unknown[], (_, i) => numberAt(list, i, `${at}.${i}`)) } };
  } catch (e) {
    if (e instanceof EditError) return undefined;
    throw e;
  }
}

/** Swaps `scale`'s rule key for another in place, in the same position, since record order is emission order. */
function swapRule(scale: Holder, from: string | null, to: string, value: unknown): void {
  const entries = Object.entries(scale);
  for (const [k] of entries) delete scale[k];
  for (const [k, v] of entries) setOwn(scale, k === from ? to : k, k === from ? value : v);
  if (from === null) setOwn(scale, to, value);
}

/**
 * `definition` with each edited scale written back. A number the scale reads through a reference or a per-axis branch
 * is written where it lives — `{seeds.ui-base}` changes the seed, and only the branch for `selection` — so every other
 * axis value keeps its own. Changing a scale's rule kind replaces the rule for every axis value. It is refused when the
 * old rule was anything but a plain literal, since that would flatten it, and when the base differs by axis, since the
 * other values' bases were set for the old kind.
 */
export function applyScaleEdits(
  definition: ThemeDefinition,
  edits: Readonly<Record<string, ScaleEdit>>,
  selection: AxisChoice,
): ScaleEditResult {
  const root = structuredClone(definition) as ThemeDefinition & { scales?: Record<string, Holder> };
  const writes = new Map<Holder, Map<string | number, number>>();
  const write = (slot: Slot, value: number) => {
    let byKey = writes.get(slot.holder);
    if (!byKey) writes.set(slot.holder, (byKey = new Map()));
    const pending = byKey.get(slot.key);
    if (pending !== undefined && pending !== value) throw new EditError(`${slot.where} would need to be both ${pending} and ${value}`);
    byKey.set(slot.key, value);
  };

  try {
    for (const [name, edit] of Object.entries(edits)) {
      const scales = root.scales;
      const scale = getOwn(scales, name);
      if (!scales || !scale) throw new EditError(`the theme defines no scale "${name}"`);
      const where = `scales.${name}`;
      write(requireSlot(root, scale, 'base', `${where}.base`, selection), edit.base);

      const { rule } = edit;
      const had = kindOf(scale);
      if (had !== rule.kind) {
        const from = had ? RULE_KEYS[had] : null;
        const axis = branchingAxis(root, scale, 'base');
        if (axis !== undefined) {
          throw new EditError(`${where} has a base for each ${axis}, and becoming a ${rule.kind} scale would change it for every ${axis}`);
        }
        if (from && !plainLiteral(scale[from])) {
          throw new EditError(`${where} would lose its ${from} to become a ${rule.kind} scale, and its ${from} is not a plain number`);
        }
        const value = rule.kind === 'factors' ? [...rule.factors] : rule.kind === 'ratio' ? rule.ratio : rule.step;
        swapRule(scale, from, RULE_KEYS[rule.kind], value);
        continue;
      }
      if (rule.kind === 'factors') {
        const { list, where: at } = requireFactors(scale, where, selection);
        if ((list as unknown as unknown[]).length !== rule.factors.length) {
          throw new EditError(`${at} has ${(list as unknown as unknown[]).length} factors, and the edit ${rule.factors.length}`);
        }
        rule.factors.forEach((factor, i) => write(requireSlot(root, list, i, `${at}.${i}`, selection), factor));
      } else {
        const key = RULE_KEYS[rule.kind];
        write(requireSlot(root, scale, key, `${where}.${key}`, selection), rule.kind === 'ratio' ? rule.ratio : rule.step);
      }
    }
  } catch (e) {
    if (e instanceof EditError) return { ok: false, message: `Cannot save: ${e.message}.` };
    throw e;
  }

  for (const [holder, byKey] of writes) for (const [key, value] of byKey) setOwn(holder, String(key), value);
  return { ok: true, definition: root };
}
