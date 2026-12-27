import { getOwn, setOwn } from '@weasel-js/registry';
import { derivableAxisChoices, fullAxisChoice, resolveTheme, type AxisDefs, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import { axisDependencies, declaredSteps, derive, mergeChain, type Issue, type Lookup } from '@weasel-js/theme/engine';
import { runtimeTheme } from './model';
import { stepsWhere } from './ramps';

export interface ScaleColumn {
  readonly label: string;
  readonly selection: AxisChoice;
  /** Step → value, e.g. `8px`. */
  readonly values: Readonly<Record<string, string>>;
}

export interface ScaleTable {
  readonly steps: readonly string[];
  readonly columns: readonly ScaleColumn[];
  /** Everything derive reported at the columns' selections, about any entry. */
  readonly issues: readonly Issue[];
}

/** The axes along which `entry`'s step list changes: two selections that differ only on that axis give different lists. */
function shapeAxes(entry: unknown, merged: ThemeDefinition): Set<string> {
  const axes = merged.axes ?? {};
  const lists = derivableAxisChoices(axes).map((sel) => ({ sel, steps: stepsWhere(entry, merged, sel).join('\u0000') }));
  const varying = new Set<string>();
  for (const axis of Object.keys(axes)) {
    const others = Object.keys(axes).filter((a) => a !== axis);
    const rest = (sel: AxisChoice) => JSON.stringify(others.map((a) => getOwn(sel, a)));
    const seen = new Map<string, string>();
    for (const { sel, steps } of lists) {
      const key = rest(sel);
      const before = seen.get(key);
      if (before === undefined) seen.set(key, steps);
      else if (before !== steps) varying.add(axis);
    }
  }
  return varying;
}

/**
 * The scale as a table: a column per value of each axis its final values or its own step list vary on, each listing the
 * steps the scale has at that column's selection. A step another entry made in place of the scale's is left out.
 */
export function scaleTable(def: ThemeDefinition, lookup: Lookup, scale: string): ScaleTable {
  const merged = mergeChain(def, lookup);
  const entry = getOwn(merged.scales ?? {}, scale);
  if (!entry) return { steps: [], columns: [], issues: [] };
  const declared = declaredSteps(entry, merged);
  const deps = axisDependencies(def, lookup);
  const varying = shapeAxes(entry, merged);
  for (const step of declared) for (const axis of deps[`${scale}-${step}`]?.all ?? []) varying.add(axis);
  const axes: AxisDefs = Object.fromEntries(Object.entries(merged.axes ?? {}).filter(([axis]) => varying.has(axis)));
  const theme = runtimeTheme(def, lookup);
  const declaredIn = new Map<string, number>();
  const replacedIn = new Map<string, number>();
  const count = (counts: Map<string, number>, step: string) => counts.set(step, (counts.get(step) ?? 0) + 1);
  const issues: Issue[] = [];
  const columns = derivableAxisChoices(axes).map((selection) => {
    const { tokens, provenance, issues: raised } = derive(def, selection, lookup);
    issues.push(...raised);
    // What the preview applies: a step pinned to `{space-md}` reads as space-md's value here, not the reference.
    const resolved = resolveTheme(theme, selection) as Readonly<Record<string, string>>;
    const values: Record<string, string> = {};
    // Only the steps the scale has here: a pin on a step it lacks here stands alone and is not the scale's.
    for (const step of stepsWhere(entry, merged, fullAxisChoice(merged.axes ?? {}, selection))) {
      count(declaredIn, step);
      const token = getOwn(tokens, `${scale}-${step}`);
      const p = getOwn(provenance, `${scale}-${step}`);
      if (!token) continue;
      // Another scale, a ramp, a semantic or a component made the token: the scale's parameters do not make it.
      if ((p?.layer === 'scales' && p.entry === scale) || p?.layer === 'pins') setOwn(values, step, getOwn(resolved, `--wzl-${scale}-${step}`) ?? String(token.value));
      else count(replacedIn, step);
    }
    const label = Object.entries(selection).map(([axis, value]) => `${axis}=${value}`).join(', ') || 'value';
    return { label, selection, values };
  });
  // A step another entry replaced in every column that has it is not the scale's.
  const steps = declared.filter((step) => (replacedIn.get(step) ?? 0) < (declaredIn.get(step) ?? 0));
  return { steps, columns, issues };
}
