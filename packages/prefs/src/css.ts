// A store's values as CSS custom properties: one block for what every choice
// of the selectors shares, and one for each choice a split value tells apart.

import { catalogUnit } from '@weasel-js/quantity';
import { trimNumber } from '@weasel-js/geom';
import { type PrefGroup, prefHoldsValue, prefLeafLacks, prefLeaves, prefValueAt, isPrefScope, type PrefChainOf, type PrefScope, type PrefOverridesLookup, type PrefSelection, type PrefEnum, type PrefLeaf, type PrefNumber, prefQuantityShown, type PrefQuantity, resolvePrefUnit } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER, prefScopeMember } from '@weasel-js/prefs-schema/internal';
import { repairedOverridesOf } from './repairedOverrides';
import { admittedSelectors, prefReadSelectors, prefSelectorGroups, prefSelectors } from './splitCheck';
import { unsetHeldOf } from './snapshot';
import { compositeKey, createWarnOnce, isFiniteNumber } from '@weasel-js/registry';

/** How {@link prefsCss} names and writes things. */
export interface PrefsCssOptions {
  /** The selector of the element the properties are set on, and the selectors' attributes read from. Default `:root`;
   *  `:host` matches the attributes the way a shadow root's sheet has to, as `:host([…])`. */
  root?: string;
  /** The custom property a leaf is written as, or `null` to leave the leaf out. Default: `--`, then the path with
   *  each `.` and each capital turned into a `-` (`look.gridGap` is `--look-grid-gap`). */
  property?: (path: string, leaf: PrefLeaf) => string | null;
  /** The attribute a selector's option is read from. Default: `data-`, then the path as a property spells it. */
  attribute?: (selector: string) => string;
  /** The CSS text of a value, `null` to leave it out, or `undefined` for what its kind writes by itself. */
  value?: (value: unknown, leaf: PrefLeaf, path: string) => string | null | undefined;
}

/** What {@link prefsCss} reads of a store: any `PrefsStore` is one. */
export interface PrefsCssSource {
  schema: PrefGroup;
  values(read?: { at?: PrefSelection }): Record<string, unknown>;
  scope(path: string): PrefScope | undefined;
  get(path: string): unknown;
  /** The options each option of a selector follows; absent where none follows another. */
  chainOf?: PrefChainOf;
}

/** A path as the default names spell it: `look.gridGap` is `look-grid-gap`. */
export const kebab = (path: string): string => path.replace(/\./g, '-').replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const IDENT = /^-?[A-Za-z_][\w-]*$/;
/** Idents a custom property takes as a keyword rather than as its value. */
const CSS_WIDE = /^(?:inherit|initial|unset|revert|revert-layer|default)$/i;
/** Text no CSS color holds, which would end a declaration, a block, or the rest of the sheet. */
const UNSAFE_COLOR = /[;{}'"\\\n\r\f]|\/\*/;
/** Whether every `(` and `[` in `text` closes, in order: an open one would carry the rest of the sheet into the value. */
function bracketsBalance(text: string): boolean {
  const open: string[] = [];
  for (const c of text) {
    if (c === '(' || c === '[') open.push(c === '(' ? ')' : ']');
    else if ((c === ')' || c === ']') && open.pop() !== c) return false;
  }
  return open.length === 0;
}
const quoted = (text: string): string => `'${text.replace(/[\\']/g, '\\$&').replace(/\r\n|[\n\r\f]/g, '\\a ')}'`;

/** What a value of a built-in kind is written as, `null` for one with no CSS form. */
function cssValue(leaf: PrefLeaf, value: unknown): string | null {
  switch (leaf.kind) {
    case 'number': {
      if (!isFiniteNumber(value)) return null;
      const { unit } = leaf as PrefNumber;
      const resolved = unit ? resolvePrefUnit(unit) : undefined;
      const shown = resolved ? resolved.toDisplay(value) : value;
      const suffix = (resolved?.suffix === undefined ? undefined : catalogUnit(resolved.suffix)?.css) ?? '';
      return `${trimNumber(shown)}${suffix}`;
    }
    case 'quantity': {
      if (prefLeafLacks(leaf) !== undefined) return null;
      const { value: shown, unit } = prefQuantityShown(leaf as PrefQuantity, value);
      const css = catalogUnit(unit)?.css;
      // Left out rather than written bare: without its unit the number would mean something else.
      return shown === undefined || css === undefined ? null : `${trimNumber(shown)}${css}`;
    }
    case 'boolean':
      return typeof value === 'boolean' ? (value ? '1' : '0') : null;
    case 'color':
      return typeof value === 'string' && value !== '' && !UNSAFE_COLOR.test(value) && bracketsBalance(value) ? value : null;
    case 'enum':
      if (typeof value !== 'string' || (leaf as PrefEnum).encoding) return null;
      return IDENT.test(value) && !CSS_WIDE.test(value) ? value : quoted(value);
    case 'string':
      return typeof value === 'string' ? quoted(value) : null;
    default:
      return null;
  }
}

const warn = createWarnOnce();

/** Each path's name under `name`, null for one whose name an earlier path already took, which it warns of: the
 *  default names write `look.gridGap` and `look.grid.gap` alike. */
function claimNames(paths: Iterable<string>, name: (path: string) => string | null): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const taken = new Map<string, string>();
  for (const path of paths) {
    const named = name(path);
    const first = named === null ? undefined : taken.get(named);
    if (first !== undefined) warn(`[prefs] "${path}" and "${first}" are both written as ${named}; leaving out "${path}"`);
    else if (named !== null) taken.set(named, path);
    out.set(path, first === undefined ? named : null);
  }
  return out;
}

/** One choice of options, a selector's path and its option per step, and the value read under it. */
type Told = { under: [selector: string, option: string][]; value: unknown };

/** Every choice of options a held value tells apart, outermost selector first. */
function toldApart(held: unknown, optionsOf: (selector: string) => readonly string[], absent: unknown, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined): Told[] {
  const out: Told[] = [];
  const walk = (value: unknown, under: Told['under']): void => {
    if (!isPrefScope(value)) {
      // The root block already holds what no choice of options tells apart.
      if (under.length > 0) out.push({ under, value });
      return;
    }
    const options = optionsOf(value.$by);
    const scope = value;
    // What a scope holds nothing for reads `absent` as it is, never resolved again, though it be a scope.
    const step = (option: string | undefined, at: Told['under']): void => {
      const member = prefScopeMember(scope, option, overridesOf, chainOf);
      if (member !== PREF_NO_MEMBER) walk(member, at);
      else if (at.length > 0) out.push({ under: at, value: absent });
    };
    const overrides = overridesOf(value.$by) ?? [];
    const proposes = !Array.isArray(overrides) && Object.keys(overrides).length > 0;
    // An admitted selector has no attribute to match, and a scope with no value of an option's own, held or proposed,
    // tells none apart: what no option is named for stands for all of them.
    if (options.length === 0 || (Object.keys(value.$in).length === 0 && !proposes)) {
      step(undefined, under);
      return;
    }
    for (const option of options) step(option, [...under, [value.$by, option]]);
  };
  walk(held, []);
  return out;
}

/**
 * The store's values as CSS custom properties.
 *
 * The first block sets every leaf on `root`, a split one at the member the
 * selectors name with nothing stored (an auto one at its `auto.value`), so a page that sets no attribute still has a
 * value for each. A block follows for each choice of options some value tells
 * apart, matched by an attribute per selector on that same element; a selector
 * is written under each of its own options too. Every block is inside
 * `:where()`, so none outranks another by how many attributes it names, and a
 * rule of the page's own wins. Blocks naming more selectors come later.
 *
 * A number is written in its display unit where the unit's suffix is a CSS
 * unit, and bare otherwise; a boolean as `1` or `0`; a color as it is held, unless its
 * text could end its rule or leaves a bracket open; an
 * enum's option as an identifier; a string quoted. A leaf of any other kind is
 * left out unless `value` writes it. Where two leaves' properties, or two
 * selectors' attributes, come out the same name, the first keeps it and the
 * other is left out, with a warning.
 */
export function prefsCss(store: PrefsCssSource, options: PrefsCssOptions = {}): string {
  const root = options.root ?? ':root';
  const property = options.property ?? ((path: string): string => `--${kebab(path)}`);
  const attribute = options.attribute ?? ((selector: string): string => `data-${kebab(selector)}`);
  const leaves = new Map([...prefLeaves(store.schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  const selectors = prefSelectors(leaves);
  const admitted = admittedSelectors(store.schema);
  const source = { selectors, admitted, readSelectors: prefReadSelectors(leaves), groups: prefSelectorGroups(leaves) };
  const defaults = Object.fromEntries([...selectors.keys()].map((path) => {
    const leaf = leaves.get(path)!;
    const held = unsetHeldOf(source, leaf);
    return [path, typeof held === 'string' ? held : leaf.default as string];
  }));
  const base = store.values({ at: defaults });
  const properties = claimNames(leaves.keys(), (path) => property(path, leaves.get(path)!));
  const attributes = claimNames(selectors.keys(), attribute);

  const blocks = new Map<string, { under: Told['under']; lines: string[] }>();
  const declare = (under: Told['under'], path: string, leaf: PrefLeaf, value: unknown): void => {
    const name = properties.get(path);
    if (name == null || under.some(([selector]) => attributes.get(selector) == null)) return;
    const given = options.value?.(value, leaf, path);
    const text = given === undefined ? cssValue(leaf, value) : given;
    if (text === null) return;
    const key = compositeKey(under.flat());
    if (!blocks.has(key)) blocks.set(key, { under, lines: [] });
    blocks.get(key)!.lines.push(`  ${name}: ${text};`);
  };

  for (const [path, leaf] of leaves) {
    declare([], path, leaf, prefValueAt(base, path));
    const own = selectors.get(path);
    if (own) for (const option of own) declare([[path, option]], path, leaf, option);
    const held = store.scope(path);
    if (!held) continue;
    for (const { under, value } of toldApart(held, (selector) => selectors.get(selector) ?? [], leaf.default, repairedOverridesOf(leaf, source), store.chainOf)) {
      declare(under, path, leaf, value);
    }
  }

  return [...blocks.values()]
    .map((block, i) => ({ ...block, i }))
    .sort((a, b) => a.under.length - b.under.length || a.i - b.i)
    .map(({ under, lines }) => {
      const matched = under.map(([selector, option]) => `[${attributes.get(selector)!}=${quoted(option)}]`).join('');
      const at = root === ':host' && matched !== '' ? `:host(${matched})` : `${root}${matched}`;
      return `:where(${at}) {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');
}

/**
 * The attribute for each selector and the option it is set to: what to set
 * on the `root` element for the blocks of {@link prefsCss} to match the
 * store's own choice. A selector whose attribute an earlier one already
 * has is left out, as {@link prefsCss} leaves it out.
 */
export function prefsCssAttributes(store: Pick<PrefsCssSource, 'schema' | 'get'>, options: Pick<PrefsCssOptions, 'attribute'> = {}): Record<string, string> {
  const attribute = options.attribute ?? ((selector: string): string => `data-${kebab(selector)}`);
  const attributes = claimNames(prefSelectors(prefLeaves(store.schema)).keys(), attribute);
  return Object.fromEntries([...attributes].flatMap(([path, name]) => (name === null ? [] : [[name, store.get(path) as string]])));
}
