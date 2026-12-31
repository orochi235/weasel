import { deepEqual, setOwn, getOwn } from '@weasel-js/registry';
import { enumerateAxisChoices, fullAxisChoice, axisChoiceKey, type AxisDefs, type AxisChoice, type Varying } from '../model/axes.ts';
import { tokenAt } from '../model/chainTokens.ts';
import type { SerializableColorList } from '../values/colorListItems.ts';
import type { ThemeDefinition } from '../model/definition.ts';
import { isSafeTokenName, type RawToken } from '../model/dtcg/types.ts';
import { derive } from './derivation/derive.ts';
import { mergeChain, type Lookup } from './settling/merge.ts';
import { declaredSteps } from './settling/steps.ts';

/**
 * A definition with every rule run: plain or `by`-varying tokens, references intact.
 * A branch `derive` could not produce is left out, so at runtime it falls through to the parent; definitions with
 * issues still bake, because the editor bakes mid-edit and the build refuses them before baking. Cycles and dangling
 * references still throw, as they do in `derive`.
 */
export interface BakedTheme {
  readonly name: string;
  readonly extends: string | null;
  readonly axes: AxisDefs;
  /** In layer order, then definition order. */
  readonly tokens: Readonly<Record<string, Varying<RawToken>>>;
  /** Each ramp this definition declares, or whose inherited steps it changes → its step names in order, which the tokens alone do not keep. */
  readonly ramps?: Readonly<Record<string, readonly string[]>>;
  readonly tints?: SerializableColorList;
}

/** Drop undefined fields so tokens compare and serialize the same way. */
function normalize(t: RawToken): RawToken {
  return {
    type: t.type,
    value: t.value,
    ...(t.alpha !== undefined ? { alpha: t.alpha } : {}),
    ...(t.description !== undefined ? { description: t.description } : {}),
    ...(t.scope !== undefined ? { scope: t.scope } : {}),
  };
}

const same = (a: RawToken | undefined, b: RawToken | undefined) => deepEqual(a, b, { undefinedAsAbsent: true });

/** Axis-choice key → that choice's derived tokens. */
type Table = Map<string, Record<string, RawToken>>;

function table(def: ThemeDefinition, axes: AxisDefs, lookup: Lookup | undefined): Table {
  const out: Table = new Map();
  for (const sel of enumerateAxisChoices(axes)) {
    const { tokens } = derive(def, sel, lookup);
    const normalized: Record<string, RawToken> = {};
    for (const [name, t] of Object.entries(tokens)) setOwn(normalized, name, normalize(t));
    out.set(axisChoiceKey(axes, sel), normalized);
  }
  return out;
}

/** Token names in definition order: ramps, scales, semantics, components, then pins no earlier layer produces. */
function definitionOrder(def: ThemeDefinition): string[] {
  const names = new Set<string>();
  for (const layer of [def.ramps, def.scales]) {
    for (const [name, entry] of Object.entries(layer ?? {})) for (const step of declaredSteps(entry, def)) names.add(`${name}-${step}`);
  }
  for (const layer of [def.semantics, def.components, def.pins]) for (const name of Object.keys(layer ?? {})) names.add(name);
  return [...names];
}

/** Derive `definition` at every selection and fold the results into one record of tokens with no rules left. */
export function bake(definition: ThemeDefinition, lookup?: Lookup): BakedTheme {
  return bakeChain(definition, lookup).at(-1)!;
}

/** `definition` and every theme it extends, baked, root first. */
export function bakeChain(definition: ThemeDefinition, lookup?: Lookup): BakedTheme[] {
  const merged = mergeChain(definition, lookup);
  const parentDef = definition.extends ? lookup?.(definition.extends) : undefined;
  const above = parentDef ? bakeChain(parentDef, lookup) : [];
  return [...above, bakeOver(definition, merged, above, lookup)];
}

function bakeOver(definition: ThemeDefinition, merged: ThemeDefinition, above: readonly BakedTheme[], lookup: Lookup | undefined): BakedTheme {
  const axes = merged.axes ?? {};
  const own = table(definition, axes, lookup);

  const at = (sel: AxisChoice, name: string) => {
    const tokens = own.get(axisChoiceKey(axes, sel));
    return getOwn(tokens, name);
  };
  /** What the runtime shows for `name` from the themes above. */
  const inherited = (sel: AxisChoice, name: string) => tokenAt(above, name, fullAxisChoice(axes, sel));

  const produced = new Set([...own.values()].flatMap((t) => Object.keys(t)));
  const ordered = definitionOrder(merged).filter((n) => produced.has(n));
  const names = [...ordered, ...[...produced].filter((n) => !ordered.includes(n))];

  const selections = enumerateAxisChoices(axes);
  const tokens: Record<string, Varying<RawToken>> = {};
  for (const name of names) {
    // A selection this definition produced nothing at cannot unset the token, so it never counts as a change.
    if (selections.every((sel) => at(sel, name) === undefined || same(at(sel, name), inherited(sel, name)))) continue;

    const varying = Object.entries(axes).filter(([axis, d]) =>
      selections.some((sel) => Object.keys(d.values).some((v) => !same(at(sel, name), at({ ...sel, [axis]: v }, name)))),
    );

    const build = (i: number, sel: Record<string, string>): Varying<RawToken> | undefined => {
      // Not `fullAxisChoice`: a default the editor holds mid-edit may name no value, which no selection was derived at.
      if (i === varying.length) return at(selections.find((s) => Object.entries(sel).every(([a, v]) => getOwn(s, a) === v)) ?? sel, name);
      const [axis, d] = varying[i];
      const branch: Record<string, unknown> = { by: axis };
      let any = false;
      for (const v of Object.keys(d.values)) {
        const x = build(i + 1, { ...sel, [axis]: v });
        if (x !== undefined) {
          setOwn(branch, v, x);
          any = true;
        }
      }
      return any ? (branch as Varying<RawToken>) : undefined;
    };
    const value = build(0, {});
    if (value !== undefined) setOwn(tokens, name, value);
  }

  const inheritedSteps = (ramp: string) => getOwn([...above].reverse().find((t) => t.ramps && Object.hasOwn(t.ramps, ramp))?.ramps, ramp);
  const ramps = Object.fromEntries(
    Object.entries(merged.ramps ?? {})
      .filter(([name]) => isSafeTokenName(name))
      .map(([name, entry]) => [name, declaredSteps(entry, merged)] as const)
      .filter(([name, steps]) => Object.hasOwn(definition.ramps ?? {}, name) || !deepEqual(steps, inheritedSteps(name))),
  );
  return {
    name: definition.name,
    extends: definition.extends ?? null,
    axes,
    tokens,
    ...(Object.keys(ramps).length > 0 ? { ramps } : {}),
    ...(definition.tints !== undefined ? { tints: definition.tints } : {}),
  };
}
