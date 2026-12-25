import { getOwn, setOwn } from '@weasel-js/registry';
import { enumerateAxisChoices, resolveTheme, type AxisDefs, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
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
  const steps = declaredSteps(entry, merged);
  const deps = axisDependencies(def, lookup);
  const varying = new Set(steps.flatMap((step) => deps[`${scale}-${step}`]?.all ?? []));
  const axes: AxisDefs = Object.fromEntries(Object.entries(merged.axes ?? {}).filter(([axis]) => varying.has(axis)));
  const theme = runtimeTheme(def, lookup);
  const columns = enumerateAxisChoices(axes).map((selection) => {
    const tokens = derive(def, selection, lookup).tokens;
    // What the preview applies: a step pinned to `{space-md}` reads as space-md's value here, not the reference.
    const resolved = resolveTheme(theme, selection) as Readonly<Record<string, string>>;
    const values: Record<string, string> = {};
    for (const step of steps) {
      const token = getOwn(tokens, `${scale}-${step}`);
      if (token) setOwn(values, step, getOwn(resolved, `--wzl-${scale}-${step}`) ?? String(token.value));
    }
    const label = Object.entries(selection).map(([axis, value]) => `${axis}=${value}`).join(', ') || 'value';
    return { label, selection, values };
  });
  return { steps, columns };
}
