import { axisScheme, fullAxisChoice, valuesOf, wzlValue, type AxisDefs, type AxisChoice } from '../model/axes';
import { blendOwnTokens, heaviestAxisChoice, type AxisWeights } from '../values/blendTheme';
import { resolveOwnTokens, themeAxes } from '../model/resolveTheme';
import type { Theme } from '../model/theme';
import { declarableValue } from './declarationValue';
import { scrollbarTokensOf } from './scrollbars';
import { holdRule, styleRootOf } from './themeSheet';
import { warnThemeOnce } from './warnOnce';
import { getOwn } from '@weasel-js/registry';

export { __resetThemeSheet } from './themeSheet';

/** The declarations of `tokens`, less any whose value would end its declaration or rule, and the names it kept. */
function declarations(theme: Theme, tokens: Readonly<Record<string, string>>): { decls: (readonly [string, string])[]; kept: string[] } {
  const decls: (readonly [string, string])[] = [];
  const kept: string[] = [];
  for (const [name, value] of Object.entries(tokens)) {
    if (declarableValue(value)) {
      decls.push([name, value]);
      kept.push(name);
    } else {
      warnThemeOnce(`value\0${theme.name}\0${name}\0${value}`, `applyTheme: theme "${theme.name}" leaves out ${name}, whose value "${value}" would end its rule.`);
    }
  }
  return { decls, kept };
}

/** Warns, once each, of a selection axis `theme` does not declare (unless `ignoreUnknownAxes`) and of a value its axis lacks. */
function warnUnknownAxisChoice(theme: Theme, axes: AxisDefs, selection: AxisChoice, ignoreUnknownAxes: boolean): void {
  for (const [axis, value] of Object.entries(selection)) {
    const def = getOwn(axes, axis);
    if (!def) {
      if (ignoreUnknownAxes) continue;
      warnThemeOnce(
        `axis-name\0${theme.name}\0${axis}`,
        `applyTheme: theme "${theme.name}" declares no axis "${axis}", so it is ignored. Its axes: ${Object.keys(axes).join(', ') || 'none'}. Pass \`ignoreUnknownAxes\` where one selection is shared across themes on purpose.`,
      );
    } else if (!Object.hasOwn(valuesOf(def), value)) {
      warnThemeOnce(
        `axis\0${theme.name}\0${axis}\0${value}`,
        `applyTheme: theme "${theme.name}" has no ${axis} "${value}"; using "${def.default}". Its ${axis} values: ${Object.keys(valuesOf(def)).join(', ') || 'none'}.`,
      );
    }
  }
}

/** What an element holds from its last `applyTheme`, so the next one, or its release, can let go of it. */
interface Hold {
  readonly letGo: () => void;
  /** The axes whose attributes are this application's to take off. */
  axes: readonly string[];
}
const holds = new WeakMap<HTMLElement, Hold>();

/** Options for `applyTheme`. */
export interface ApplyThemeOptions {
  /** Blend the theme along the axes these name; see `blendTheme`. */
  weights?: AxisWeights;
  /** Leave unwarned a selection axis the theme does not declare: for one selection shared across themes on purpose. */
  ignoreUnknownAxes?: boolean;
}

/** The axis pairs, rule body (and its declarations) and scrollbar tokens the body declares, that `applyTheme` holds for `theme` at `selection`. */
function themeRule(theme: Theme, selection: AxisChoice, options: ApplyThemeOptions) {
  const axes = themeAxes(theme);
  const sel = fullAxisChoice(axes, selection);
  const picked = Object.entries(sel);
  const leaning = options.weights ? heaviestAxisChoice(theme, options.weights, sel) : sel;
  const scheme = Object.entries(leaning).map(([a, v]) => axisScheme(axes, a, v)).find((s) => s !== undefined);
  // The theme's own tokens: a built-in one it leaves out is the page's, not declared again here.
  const tokens = options.weights ? blendOwnTokens(theme, options.weights, sel) : resolveOwnTokens(theme, sel);
  const { decls, kept } = declarations(theme, tokens);
  const declared: (readonly [string, string])[] = [...(scheme ? [['color-scheme', scheme] as const] : []), ...decls];
  const body = declared.map(([p, v]) => `${p}: ${v};`).join(' ');
  const scrollbars = scrollbarTokensOf(kept.map((k) => k.slice('--wzl-'.length)));
  return { picked, body, declared, scrollbars };
}

/**
 * The declarations of the rule `applyTheme` would hold for `theme` at `selection`, as property and value: its
 * `color-scheme` and each token value it keeps, warning of no selection it sets aside. For a provider whose
 * element carries them inline in its first markup, before its rule can be placed in the element's root.
 *
 * @internal
 */
export function themeDeclarations(theme: Theme, selection: AxisChoice = {}, options: ApplyThemeOptions = {}): readonly (readonly [string, string])[] {
  return themeRule(theme, selection, options).declared;
}

/**
 * Apply `theme` at `selection` to `el`'s subtree, and return the release.
 *
 * Stamps `data-wzl-theme` and one `data-wzl-<axis>` per axis, and holds a
 * matching rule block in the stylesheet of the document or shadow root `el`
 * lives in. Deliberately not inline properties: the cascade then does the
 * work, per-subtree overrides are just a different theme name, and no
 * `!important` is ever needed. No-op outside a DOM.
 *
 * The root is read at the call, and a detached element takes its document. An
 * element mounted into another root afterward, or moved to one (a shadow root,
 * a popout), keeps its attributes but leaves the rule behind: apply again there.
 *
 * An element holds one application: applying again replaces what it held, so
 * a caller restyling one root never has to release. The release is for a
 * subtree that goes away. It takes the attributes back off and lets go of the
 * rule, which leaves the sheet once no element holds it; a release whose
 * element has since been given something else does nothing.
 *
 * With `weights`, the rule holds the theme blended along the axes they name
 * (see `blendTheme`), under the same attributes: applying again with the next
 * weights is one step of a transition between two selections. Its
 * `color-scheme` is that of the value each axis weighs most.
 *
 * Two different themes may share a name. The second held at once has its rule
 * kept to its own elements by a `data-wzl-variant` attribute, matched inside
 * `:where()` so the rule's specificity is the first's.
 *
 * In development it warns, once each, of a selection axis the theme does not
 * declare and of an axis value the theme lacks, which takes the axis default.
 */
export function applyTheme(el: HTMLElement, theme: Theme, selection: AxisChoice = {}, options: ApplyThemeOptions = {}): () => void {
  if (typeof document === 'undefined') return () => {};

  warnUnknownAxisChoice(theme, themeAxes(theme), selection, options.ignoreUnknownAxes ?? false);
  const { picked, body, scrollbars } = themeRule(theme, selection, options);
  const names = picked.map(([a]) => a);
  // Held before the last one is let go, so re-applying the same rule rewrites nothing.
  const { variant, release: releaseRule } = holdRule(styleRootOf(el), [['theme', theme.name], ...picked], body, scrollbars);
  const prior = holds.get(el);
  // Registered before the first DOM write: a write runs custom-element reactions synchronously, and an application
  // one of them makes is the later one, so it wins whole. Until this one's writes finish, its axes cover what the
  // prior application stamped and this one has not yet taken off, for a nested application to clear.
  const entry: Hold = {
    letGo: () => {
      if (holds.get(el) === entry) holds.delete(el);
      releaseRule();
    },
    axes: [...new Set([...names, ...(prior?.axes ?? [])])],
  };
  holds.set(el, entry);
  prior?.letGo();
  const mine = (): boolean => holds.get(el) === entry;
  const release = (): void => {
    if (!mine()) return;
    entry.letGo();
    // A reaction to one removal may apply a theme here again; what it stamps is its own.
    for (const a of ['theme', 'variant', ...entry.axes]) {
      if (holds.has(el)) return;
      el.removeAttribute(`data-wzl-${a}`);
    }
  };

  const writes: (() => void)[] = [
    // An axis the last application stamped and this one has not would still match that theme's rules.
    ...(prior?.axes ?? []).filter((a) => !names.includes(a)).map((a) => () => el.removeAttribute(`data-wzl-${a}`)),
    () => el.setAttribute('data-wzl-theme', wzlValue(theme.name)),
    ...picked.map(([a, v]) => () => el.setAttribute(`data-wzl-${a}`, wzlValue(v))),
    () => (variant === 0 ? el.removeAttribute('data-wzl-variant') : el.setAttribute('data-wzl-variant', String(variant))),
  ];
  for (const write of writes) {
    write();
    if (!mine()) return release;
  }
  entry.axes = names;
  // The attributes go only through `release`: a hold replaced by the next application leaves them to it.
  return release;
}
