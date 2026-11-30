import { getOwn, setOwn } from '@weasel-js/registry';
import { axisScheme, axisValueProblem, enumerateAxisChoices, fullAxisChoice, pickAll, wzlAttr, type AxisDefs, type AxisChoice } from '../../axes.ts';
import { tokenAt } from '../../chainTokens.ts';
import { mixAlpha } from '../../dtcg/color.ts';
import { refTarget, resolveTokens } from '../../dtcg/resolve.ts';
import type { RawToken } from '../../dtcg/types.ts';
import type { BakedTheme } from '../bake.ts';
import type { AxisDependency } from '../deps.ts';
import { scrollbarRules, stylesScrollbars } from '../../scrollbars.ts';

/** One theme to write as CSS: its baked tokens and the axes each token depends on. */
export interface EmitInput {
  readonly baked: BakedTheme;
  readonly deps: Readonly<Record<string, AxisDependency>>;
  /** The default theme alone gets `:root` and the unscoped selectors. */
  readonly isDefault: boolean;
}

/** A reference becomes `var()` (or `color-mix()` with an alpha); a literal is resolved. */
export function cssValue(name: string, token: RawToken): string {
  const target = refTarget(token.value);
  if (target === null) return getOwn(resolveTokens({ [name]: token }), name)!;
  if (token.alpha === undefined) return `var(--wzl-${target})`;
  return mixAlpha(`var(--wzl-${target})`, token.alpha);
}

/** Non-empty subsets of the axes, in declaration order, smallest first. */
function axisSets(axes: AxisDefs): string[][] {
  const names = Object.keys(axes);
  const sets: string[][] = [];
  for (let mask = 1; mask < 1 << names.length; mask += 1) sets.push(names.filter((_, i) => mask & (1 << i)));
  return sets.sort((a, b) => a.length - b.length);
}

function combinations(axes: AxisDefs, set: readonly string[]): AxisChoice[] {
  let out: Record<string, string>[] = [{}];
  for (const axis of set) out = out.flatMap((s) => Object.keys(getOwn(axes, axis)!.values).map((v) => ({ ...s, [axis]: v })));
  return out;
}

function checkSchemes({ name, axes }: BakedTheme): void {
  for (const [axis, def] of Object.entries(axes)) {
    for (const [value, entry] of Object.entries(def.values)) {
      const problem = axisValueProblem(value, entry);
      if (problem) throw new Error(`Theme "${name}": axis "${axis}": ${problem}`);
    }
  }
  const carrying = Object.keys(axes).filter((a) => Object.values(axes[a].values).some((v) => v.scheme));
  if (carrying.length > 1) throw new Error(`Theme "${name}": only one axis may carry a color scheme, but ${carrying.join(' and ')} do`);
}

/** The theme's axes followed by any the default has and it lacks; a shared axis gets both themes' values. */
function combineAxes(own: AxisDefs, other: AxisDefs): AxisDefs {
  const out: Record<string, AxisDefs[string]> = {};
  for (const [name, def] of Object.entries(own)) setOwn(out, name, { ...def, values: { ...getOwn(other, name)?.values, ...def.values } });
  for (const [name, def] of Object.entries(other)) if (!Object.hasOwn(out, name)) setOwn(out, name, def);
  return out;
}

/** A theme as the runtime sees it: each token from the nearest theme in its `extends` chain that has it at a selection. */
class Resolved {
  readonly axes: AxisDefs;
  readonly names: readonly string[];
  /** Root first. */
  private readonly chain: readonly BakedTheme[];
  private readonly memo = new Map<string, Map<string, string>>();

  constructor(axes: AxisDefs, chain: readonly BakedTheme[]) {
    this.axes = axes;
    this.chain = chain;
    this.names = [...new Set(chain.flatMap((t) => Object.keys(t.tokens)))];
  }

  token(name: string, sel: AxisChoice): RawToken | undefined {
    return tokenAt(this.chain, name, fullAxisChoice(this.axes, sel));
  }

  /** What a browser computes: every `var()` substituted, down to literals. */
  expanded(name: string, sel: AxisChoice, stack: readonly string[] = []): string {
    const key = JSON.stringify(fullAxisChoice(this.axes, sel));
    const memo = this.memo.get(key) ?? this.memo.set(key, new Map()).get(key)!;
    const hit = memo.get(name);
    if (hit !== undefined) return hit;
    const token = this.token(name, sel);
    if (!token) return `<unset ${name}>`;
    if (stack.includes(name)) return '<cycle>';
    const value = cssValue(name, token).replace(/var\(--wzl-([^)]+)\)/g, (_, n: string) => this.expanded(n, sel, [...stack, name]));
    memo.set(name, value);
    return value;
  }
}

/** `baked` and every theme above it, root first. */
function chainOf(baked: BakedTheme, byName: ReadonlyMap<string, BakedTheme>): BakedTheme[] {
  if (!baked.extends) return [baked];
  const parent = byName.get(baked.extends);
  if (!parent) throw new Error(`Theme "${baked.name}" extends "${baked.extends}", which is not being emitted`);
  return [...chainOf(parent, byName), baked];
}

const union = (axes: AxisDefs, ...sets: (readonly string[] | undefined)[]) => {
  const all = new Set(sets.flatMap((s) => s ?? []));
  return Object.keys(axes).filter((a) => all.has(a));
};

interface Plan {
  readonly theme: string;
  readonly axes: AxisDefs;
  /** Axes that emit `color-scheme` for this theme. */
  readonly schemes: AxisDefs;
  readonly names: readonly string[];
  readonly all: (name: string) => readonly string[];
  readonly own: (name: string) => readonly string[];
  readonly value: (name: string, sel: AxisChoice) => RawToken | undefined;
  /** Whether the theme has the token at some selection. */
  readonly has: (name: string) => boolean;
}

/** Declarations clearing tokens a theme lacks, so its subtree inherits none from an outer theme that has them. */
const unset = (names: readonly string[]) => names.map((n) => `  --wzl-${n}: initial;`);

/**
 * Every token of the theme at the default selection, for an element stamping the theme and no axis: it would
 * otherwise inherit what an outer element's axis attributes, or an outer theme `applyTheme` wrote, chose.
 * `:where()` so any axis block, and any consumer rule, outranks it. A non-default theme also needs `:root:where()`,
 * emitted right after `:root`, to outrank the default theme there.
 */
function defaultsBlock(lines: string[], plan: Plan, names: readonly string[], onRoot = false): void {
  const decls = names.flatMap((n) => {
    const token = plan.value(n, {});
    return token ? [`  --wzl-${n}: ${cssValue(n, token)};`] : [];
  });
  const schemes = Object.entries(plan.axes).flatMap(([a, d]) => {
    const scheme = axisScheme(plan.schemes, a, d.default);
    return scheme ? [`  color-scheme: ${scheme};`] : [];
  });
  if (decls.length + schemes.length === 0) return;
  const where = `:where(${wzlAttr('theme', plan.theme)})`;
  lines.push(...(onRoot ? [`:root${where},`] : []), `${where} {`, ...schemes, ...decls, '}', '');
}

function blocks(lines: string[], plan: Plan, selector: (attrs: string) => string[]): void {
  const { axes, names } = plan;
  for (const set of axisSets(axes)) {
    // A token joins every set inside its own, so an element stamping only some of its axes reads the rest at their defaults.
    const members = names.filter((n) => plan.all(n).length > 0 && set.every((a) => plan.all(n).includes(a)));
    const hasOwn = (n: string) => plan.own(n).length > 0;
    const ownFirst = [...members.filter(hasOwn), ...members.filter((n) => !hasOwn(n))];
    const schemeAxis = set.length === 1 ? set[0] : undefined;

    for (const combo of combinations(axes, set)) {
      const scheme = schemeAxis ? axisScheme(plan.schemes, schemeAxis, getOwn(combo, schemeAxis)!) : undefined;
      if (ownFirst.length === 0 && !scheme) continue;
      const attrs = set.map((a) => wzlAttr(a, getOwn(combo, a)!)).join('');
      const decls = ownFirst.flatMap((name) => {
        const token = plan.value(name, combo);
        return token ? [`  --wzl-${name}: ${cssValue(name, token)};`] : [];
      });
      lines.push(...selector(attrs), ...(scheme ? [`  color-scheme: ${scheme};`] : []), ...decls, '}', '');
    }
  }
}

/**
 * The `tokens.css` text for a set of themes. Each non-default theme is written as its difference from the default,
 * scoped to `[data-wzl-theme]`. Throws unless exactly one theme is the default.
 */
export function emitCss(themes: readonly EmitInput[]): string {
  const defaults = themes.filter((t) => t.isDefault);
  if (defaults.length !== 1) throw new Error(`emitCss needs exactly one default theme, got ${defaults.length}`);
  for (const t of themes) checkSchemes(t.baked);

  const byName = new Map(themes.map((t) => [t.baked.name, t.baked]));
  const def = defaults[0];
  const defResolved = new Resolved(def.baked.axes, [def.baked]);

  // A non-default theme is written as its difference from the default, not from its parent: the default's
  // declarations are the only ones every element can see, and a parent's blocks are scoped to the parent's name.
  const diffed = themes.filter((t) => !t.isDefault).map((t) => {
    const axes = combineAxes(t.baked.axes, def.baked.axes);
    const resolved = new Resolved(t.baked.axes, chainOf(t.baked, byName));
    const selections = enumerateAxisChoices(axes);
    // No default-theme block matches an axis value only this theme declares, so a token varying on that axis would
    // read this theme's defaults block there, at its own default rather than the default theme's.
    const unmatched = (n: string, sel: AxisChoice) =>
      union(axes, getOwn(t.deps, n)?.all, getOwn(def.deps, n)?.all).some((a) => !Object.hasOwn(getOwn(def.baked.axes, a)?.values ?? {}, getOwn(sel, a)!));
    const differs = resolved.names.filter((n) =>
      selections.some((sel) => {
        const mine = resolved.token(n, sel);
        if (!mine) return false;
        const theirs = defResolved.token(n, sel);
        return !theirs || unmatched(n, sel) || cssValue(n, mine) !== cssValue(n, theirs) || resolved.expanded(n, sel) !== defResolved.expanded(n, sel);
      }),
    );
    return { t, axes, resolved, differs };
  });

  // Every theme declares, under its own name, whatever any non-default theme changes, so a subtree of one
  // theme nested inside another resets instead of inheriting the outer theme's values.
  const redeclared = new Set(diffed.flatMap((d) => d.differs));
  const others = diffed.map(({ t, axes, resolved }): Plan => ({
    theme: t.baked.name,
    axes,
    schemes: t.baked.axes,
    names: resolved.names.filter((n) => redeclared.has(n)),
    all: (n) => union(axes, getOwn(t.deps, n)?.all, getOwn(def.deps, n)?.all),
    own: (n) => union(axes, getOwn(t.deps, n)?.own, getOwn(def.deps, n)?.own),
    value: (n, sel) => resolved.token(n, sel),
    has: (n) => resolved.names.includes(n),
  }));

  const lines = [
    '/* GENERATED by packages/theme/scripts/build-tokens.ts — do not edit.',
    ' * Source: packages/theme/themes/<theme>.json',
    ' */',
    '',
  ];

  const { axes, name: theme } = def.baked;
  const rootValues = pickAll(def.baked.tokens, fullAxisChoice(axes, {}));
  // The default selection's scheme, not just its values: a surface that never calls
  // applyTheme would otherwise get dark colors with light native widgets.
  lines.push(':root {');
  for (const axis of Object.values(axes)) {
    const scheme = getOwn(axis.values, axis.default)?.scheme;
    if (scheme) lines.push(`  color-scheme: ${scheme};`);
  }
  for (const [name, token] of Object.entries(rootValues)) {
    if (token.description) lines.push(`  /* ${token.description.replaceAll('*/', '* /')} */`);
    lines.push(`  --wzl-${name}: ${cssValue(name, token)};`);
  }
  lines.push('}', '');
  for (const [i, plan] of others.entries()) defaultsBlock(lines, plan, diffed[i].resolved.names, true);

  const reset = Object.keys(rootValues).filter((n) => redeclared.has(n) && (getOwn(def.deps, n)?.all.length ?? 0) === 0);
  const defaultLacks = [...redeclared].filter((n) => !Object.hasOwn(def.baked.tokens, n));
  if (reset.length + defaultLacks.length > 0) {
    lines.push(
      `${wzlAttr('theme', theme)} {`,
      ...reset.map((n) => `  --wzl-${n}: ${cssValue(n, getOwn(rootValues, n)!)};`),
      ...unset(defaultLacks),
      '}',
      '',
    );
  }

  const defPlan: Plan = {
    theme,
    axes,
    schemes: axes,
    names: Object.keys(def.baked.tokens),
    all: (n) => getOwn(def.deps, n)?.all ?? [],
    own: (n) => getOwn(def.deps, n)?.own ?? [],
    value: (n, sel) => getOwn(pickAll(def.baked.tokens, fullAxisChoice(axes, sel)), n),
    has: (n) => Object.hasOwn(def.baked.tokens, n),
  };
  defaultsBlock(lines, defPlan, defPlan.names);
  blocks(lines, defPlan, (attrs) => [`${wzlAttr('theme', theme)}${attrs},`, `${attrs} {`]);

  for (const plan of others) {
    const invariant = plan.names.filter((n) => plan.all(n).length === 0);
    const lacks = [...redeclared].filter((n) => !plan.has(n));
    if (invariant.length + lacks.length > 0) {
      // `[data-wzl-theme='x']` alone already ties the default's `:root` on specificity and wins on source
      // order, since the default emits first; `:root[...]` guards only against that emission order changing.
      lines.push(`:root${wzlAttr('theme', plan.theme)},`, `${wzlAttr('theme', plan.theme)} {`);
      for (const n of invariant) {
        const token = plan.value(n, {});
        if (token) lines.push(`  --wzl-${n}: ${cssValue(n, token)};`);
      }
      lines.push(...unset(lacks), '}', '');
    }
    blocks(lines, plan, (attrs) => [`${wzlAttr('theme', plan.theme)}${attrs} {`]);
  }

  if (themes.some((t) => stylesScrollbars(Object.keys(t.baked.tokens)))) {
    lines.push(...scrollbarRules(themes.flatMap((t) => Object.keys(t.baked.axes))));
  }
  return lines.join('\n');
}
