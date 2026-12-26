import { getOwn, setOwn } from '@weasel-js/registry';
import { derivableAxisChoices, resolveTheme, type AxisDefs, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import { axisDependencies, declaredSteps, derive, mergeChain, type Lookup } from '@weasel-js/theme/engine';
import { runtimeTheme } from './model';

export interface ScaleColumn {
  readonly label: string;
  readonly selection: AxisChoice;
  /** Step → value, e.g. `8px`. */
  readonly values: Readonly<Record<string, string>>;
}

export interface ScaleTable {
  readonly steps: readonly string[];
  readonly columns: readonly ScaleColumn[];
}

export function scaleTable(def: ThemeDefinition, lookup: Lookup, scale: string): ScaleTable {
  const merged = mergeChain(def, lookup);
  const entry = getOwn(merged.scales ?? {}, scale);
  if (!entry) return { steps: [], columns: [] };
  const declared = declaredSteps(entry, merged);
  const deps = axisDependencies(def, lookup);
  const varying = new Set(declared.flatMap((step) => deps[`${scale}-${step}`]?.all ?? []));
  const axes: AxisDefs = Object.fromEntries(Object.entries(merged.axes ?? {}).filter(([axis]) => varying.has(axis)));
  const theme = runtimeTheme(def, lookup);
  const replacedIn = new Map<string, number>();
  const columns = derivableAxisChoices(axes).map((selection) => {
    const { tokens, provenance } = derive(def, selection, lookup);
    // What the preview applies: a step pinned to `{space-md}` reads as space-md's value here, not the reference.
    const resolved = resolveTheme(theme, selection) as Readonly<Record<string, string>>;
    const values: Record<string, string> = {};
    for (const step of declared) {
      const token = getOwn(tokens, `${scale}-${step}`);
      const p = getOwn(provenance, `${scale}-${step}`);
      if (!token) continue;
      // Another scale, a ramp, a semantic or a component made the token: the scale's parameters do not make it.
      if ((p?.layer === 'scales' && p.entry === scale) || p?.layer === 'pins') setOwn(values, step, getOwn(resolved, `--wzl-${scale}-${step}`) ?? String(token.value));
      else replacedIn.set(step, (replacedIn.get(step) ?? 0) + 1);
    }
    const label = Object.entries(selection).map(([axis, value]) => `${axis}=${value}`).join(', ') || 'value';
    return { label, selection, values };
  });
  // A step another layer replaced in every column is not the scale's.
  const steps = declared.filter((step) => (replacedIn.get(step) ?? 0) < columns.length);
  return { steps, columns };
}
