import { getOwn } from '@weasel-js/registry';
import {
  enumerateAxisChoices,
  fullAxisChoice,
  resolveTheme,
  type AxisDefs,
  type ResolvedTheme,
  type AxisChoice,
  type PinValue,
  type Theme,
  type ThemeDefinition,
  type Varying,
} from '@weasel-js/theme';
import { derive, mergeChain, type DeriveResult, type Lookup } from '@weasel-js/theme/engine';
import { fillPin, runtimeTheme } from './model';

export interface ModeView {
  /** `undefined` when the theme declares no mode axis, or one with no values. */
  readonly mode: string | undefined;
  readonly selection: AxisChoice;
  readonly result: DeriveResult;
  readonly resolved: ResolvedTheme;
}

export interface DerivedDraft {
  /** The draft this was derived from, which a later edit may have left behind. */
  readonly definition: ThemeDefinition;
  readonly merged: ThemeDefinition;
  readonly axes: AxisDefs;
  readonly theme: Theme;
  readonly views: readonly ModeView[];
  /** The view at the default mode: what counts and single-value columns read. */
  readonly primary: ModeView;
}

/** Everything the workbench shows for one draft. Throws as `derive` does, on a cycle or a dangling reference. */
export function deriveDraft(def: ThemeDefinition, lookup: Lookup, axisValues: AxisChoice): DerivedDraft {
  const merged = mergeChain(def, lookup);
  const axes = merged.axes ?? {};
  const theme = runtimeTheme(def, lookup, `draft-${def.name}`);
  const declared = axes.mode ? Object.keys(axes.mode.values) : [];
  // A mode axis with no values derives once, as no axis does, so its issue reaches the editor and `primary` exists.
  const modes = declared.length > 0 ? declared : [undefined];
  const views = modes.map((mode) => {
    const selection = fullAxisChoice(axes, mode === undefined ? axisValues : { ...axisValues, mode });
    return { mode, selection, result: derive(def, selection, lookup), resolved: resolveTheme(theme, selection) };
  });
  const primary = views.find((v) => v.mode === axes.mode?.default) ?? views[0];
  return { definition: def, merged, axes, theme, views, primary };
}

/** The draft with what it extends, which an editor reads its parameters from; `derived.merged` when the draft
 *  cannot be merged, since `derived` may be an older version that still derives. */
export function draftChain(draft: ThemeDefinition, lookup: Lookup, derived: DerivedDraft): ThemeDefinition {
  if (draft === derived.definition) return derived.merged;
  try {
    return mergeChain(draft, lookup);
  } catch {
    return derived.merged;
  }
}

/**
 * The pin that freezes ramp step `token` as generated, over the draft's own pin on it: at every selection of the theme
 * (every mode and density, not only the ones on screen) where the ramp generates the step and no pin applies, the color
 * it generates there. A selection where the step does not exist, where the draft already holds a leaf, or where an
 * inherited pin applies is left as it is. Undefined when there is nothing to pin.
 */
export function generatedStepPin(draft: ThemeDefinition, derived: DerivedDraft, lookup: Lookup, token: string): Varying<PinValue> | undefined {
  const all = enumerateAxisChoices(derived.axes);
  const selections = all.length > 0 ? all : [derived.primary.selection];
  const leafOf = (selection: AxisChoice): PinValue | undefined => {
    let result: DeriveResult;
    try {
      result = derive(derived.definition, selection, lookup);
    } catch {
      return undefined;
    }
    const p = getOwn(result.provenance, token);
    const value = getOwn(result.tokens, token)?.value;
    return p?.layer === 'ramps' && !p.pinned && typeof value === 'string' ? { value, type: 'color' } : undefined;
  };
  return fillPin(getOwn(draft.pins ?? {}, token), derived.axes, selections, leafOf);
}
