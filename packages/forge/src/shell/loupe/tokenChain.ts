import { composedParentOf } from '@weasel-js/gestures';
import { createPart, getOwn } from '@weasel-js/registry';
import { varRefs } from '../../frame/cssVarUse';
import type { ColorAt } from './paintedColor';
import {
  compareMatch,
  type Match,
  matching,
  scopeOf,
  type StyleRule,
  type StyleScope,
  styleRulesOf,
  type Target,
  targetOf,
} from './styleRules';

/** One declaration in a chain: what `property` is declared as, by which rule, on which element. */
export interface ChainLink {
  property: string;
  declared: string;
  selector: string;
  element: Element;
}

/** The selector a link reports for a declaration in an element's `style` attribute. */
export const INLINE = 'style attribute';

/** Longhands a chain is asked about, and the shorthands that can declare them: a shorthand holding a `var()` leaves its longhands empty in the CSSOM. */
const SHORTHANDS: Readonly<Record<string, readonly string[]>> = { 'background-color': ['background'] };
const INHERITED = (property: string) =>
  property.startsWith('--') || property === 'color' || property === '-webkit-text-fill-color';

function declaredIn(style: CSSStyleDeclaration, property: string): { value: string; important: boolean } | null {
  for (const name of [property, ...(getOwn(SHORTHANDS, property) ?? [])]) {
    const value = style.getPropertyValue(name).trim();
    if (value) return { value, important: style.getPropertyPriority(name) === 'important' };
  }
  return null;
}

/** A rule's declaration of one property. */
interface Declared {
  readonly target: Target;
  readonly value: string;
  readonly important: boolean;
}

/** The rules declaring each property asked about, read from `rules` once per property. */
function createDeclaredIndex(rules: readonly StyleRule[]): (property: string) => readonly Declared[] {
  const index = new Map<string, Declared[]>();
  return (property) => {
    let got = index.get(property);
    if (!got) {
      got = rules.flatMap((r) => {
        const d = declaredIn(r.style, property);
        return d ? [{ target: targetOf(r), ...d }] : [];
      });
      index.set(property, got);
    }
    return got;
  };
}

/**
 * The declaration of `property` that wins on `el` itself: important above normal, inline style above every rule of
 * the same importance, then the highest specificity, then the nearest `@scope` root, then the last in source order.
 * Layer order is not modeled.
 */
function winning(el: Element, property: string, rules: readonly Declared[]): ChainLink | null {
  let best: (Declared & { match: Match }) | null = null;
  for (const got of rules) {
    const match = matching(el, got.target);
    if (!match) continue;
    const wins =
      best === null ||
      (got.important && !best.important) ||
      (got.important === best.important && compareMatch(match, best.match) >= 0);
    if (wins) best = { ...got, match };
  }
  const inline = (el as Element & { style?: CSSStyleDeclaration }).style;
  const own = inline ? declaredIn(inline, property) : null;
  if (own && (best === null || own.important || !best.important)) return { property, declared: own.value, selector: INLINE, element: el };
  return best ? { property, declared: best.value, selector: best.target.selector, element: el } : null;
}

/** The rules declaring `property` that the tree `el` is in applies to it. */
type Declaring = (el: Element, property: string) => readonly Declared[];

/**
 * The winning declaration of `property` on `el`, or, for an inherited property, on its nearest ancestor that has one,
 * as it is drawn: out through a slot or a shadow root to its host, each element under its own tree's rules.
 */
function declarationOf(el: Element, property: string, declaring: Declaring): ChainLink | null {
  for (let at: Element | null = el; at; at = INHERITED(property) ? composedParentOf(at) : null) {
    const link = winning(at, property, declaring(at, property));
    if (link) return link;
  }
  return null;
}

/** Every attribute of `el` and its ancestors as drawn: what a selector or an inherited value can read from its context. */
function ancestry(el: Element): string {
  let out = '';
  for (let at: Element | null = el; at; at = composedParentOf(at)) {
    out += `<${at.tagName}`;
    for (const a of Array.from(at.attributes)) out += ` ${a.name}=${a.value}`;
  }
  return out;
}

interface Held {
  key: string;
  rules: readonly StyleRule[];
  chain: readonly ChainLink[];
}

const chains = createPart((_el: Element) => new Map<string, Held>());

/** Whether both walks found the same rules in the same order. A rule added, replaced, or moved is another object,
 *  and one whose sheet or condition stopped applying is not there. */
const sameRules = (a: readonly StyleRule[], b: readonly StyleRule[]) =>
  a.length === b.length && a.every((r, i) => r.rule === b[i]?.rule);

/** The trees whose rules a chain from `el` can read: its own, then each one it is drawn in, outward. */
function scopesAlong(el: Element): StyleScope[] {
  const out: StyleScope[] = [];
  for (let at: Element | null = el; at; at = composedParentOf(at)) {
    const scope = scopeOf(at);
    if (!out.includes(scope)) out.push(scope);
  }
  return out;
}

/**
 * How a color came to be: the declaration that sets its property, then, for each `var()` that names, the winning
 * declaration of that custom property on the element or its nearest ancestor declaring it, until a value names no
 * `var()`. A forge override is a rule like any other. An element in a shadow root is read under its root's own
 * stylesheets, which are all that apply to it, and inherits through its slot or host. User-agent styles are not
 * modeled: where the user agent sets an element's own color, as for a link or a button, an inherited property's chain
 * is that of the nearest ancestor an author rule declares it on, and empty when none does. Reused while the element's
 * computed value, its and its ancestors' attributes, and the rules each tree applies stand as they were; an edit to
 * one rule's declarations in place goes unseen.
 */
export function tokenChain(at: ColorAt): readonly ChainLink[] {
  const key = `${at.value}|${ancestry(at.element)}`;
  const byScope = new Map(scopesAlong(at.element).map((scope) => [scope, styleRulesOf(scope)] as const));
  const rules = [...byScope.values()].flat();
  const byProperty = chains(at.element);
  const held = byProperty.get(at.property);
  if (held?.key === key && sameRules(held.rules, rules)) return held.chain;
  const chain = chainOf(at, byScope);
  byProperty.set(at.property, { key, rules, chain });
  return chain;
}

function chainOf(at: ColorAt, byScope: ReadonlyMap<StyleScope, readonly StyleRule[]>): readonly ChainLink[] {
  const indexes = new Map([...byScope].map(([scope, rules]) => [scope, createDeclaredIndex(rules)] as const));
  const declaring: Declaring = (el, property) => indexes.get(scopeOf(el))?.(property) ?? [];
  const chain: ChainLink[] = [];
  const seen = new Set<string>();
  const follow = (el: Element, property: string) => {
    if (seen.has(property)) return;
    seen.add(property);
    const link = declarationOf(el, property, declaring);
    if (!link) return;
    chain.push(link);
    for (const name of varRefs(link.declared)) follow(link.element, name);
  };
  follow(at.element, at.property);
  return chain;
}
