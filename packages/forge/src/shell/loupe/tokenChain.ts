import { composedParentOf } from '@weasel-js/gestures';
import { createPart, getOwn } from '@weasel-js/registry';
import { closeOf, tokenAt } from '@weasel-js/svg';
import { varRefs } from '../../frame/cssVarSyntax';
import type { ColorAt } from './paintedColor';
import { compareMatch, type Match, matching, type Reach, reachesOf } from '../../styles/styleMatch';
import { type StyleRule, type StyleScope, styleRulesOf, type Target, targetOf } from '../../styles/styleRules';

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

/** The rules declaring a property in one tree that reaches an element. */
interface Reaching {
  readonly reach: Reach;
  readonly rules: readonly Declared[];
}

/** The rules declaring `property` in each tree that reaches `el`, outermost tree first. */
type Declaring = (el: Element, property: string) => readonly Reaching[];

/** A rule's declaration that applies to the element. */
interface Applied extends Declared {
  readonly match: Match;
  /** Its tree's place among those reaching the element, outermost first. */
  readonly depth: number;
}

/** Whether `a` beats `b`, which comes no later in its own tree's source order: by importance, then the outer tree, or
 *  the inner one where both are important, then specificity, then the nearest `@scope` root. */
function beats(a: Applied, b: Applied): boolean {
  if (a.important !== b.important) return a.important;
  if (a.depth !== b.depth) return a.important ? a.depth > b.depth : a.depth < b.depth;
  return compareMatch(a.match, b.match) >= 0;
}

/**
 * The declaration of `property` that wins on `el` itself, as `beats` ranks them. Inline style belongs to the element's
 * own tree and is above every rule of it. Layer order is not modeled.
 */
function winning(el: Element, property: string, reaching: readonly Reaching[]): ChainLink | null {
  let best: Applied | null = null;
  for (const [depth, { reach, rules }] of reaching.entries()) {
    for (const rule of rules) {
      const match = matching(el, rule.target, reach);
      if (!match) continue;
      const got = { ...rule, match, depth };
      if (best === null || beats(got, best)) best = got;
    }
  }
  const inline = (el as Element & { style?: CSSStyleDeclaration }).style;
  const own = inline ? declaredIn(inline, property) : null;
  const inlineWins = best === null || (own?.important ? !best.important || best.depth === 0 : !best.important);
  if (own && inlineWins) return { property, declared: own.value, selector: INLINE, element: el };
  return best ? { property, declared: best.value, selector: best.target.selector, element: el } : null;
}

/**
 * The winning declaration of `property` on `el`, or, for an inherited property, on its nearest ancestor that has one,
 * as it is drawn: out through a slot or a shadow root to its host.
 */
function declarationOf(el: Element, property: string, declaring: Declaring): ChainLink | null {
  for (let at: Element | null = el; at; at = INHERITED(property) ? composedParentOf(at) : null) {
    const link = winning(at, property, declaring(at, property));
    if (link) return link;
  }
  return null;
}

/** Whether `value` names `currentColor` itself: one in a `var()` is a fallback, which may not be what applies. */
function namesCurrentColor(value: string): boolean {
  for (let t = tokenAt(value, 0); t; ) {
    if (t.kind === 'ident' && t.value.toLowerCase() === 'currentcolor') return true;
    const skipped = t.kind === 'function' && t.value.toLowerCase() === 'var' ? closeOf(value, t.start) : null;
    t = tokenAt(value, skipped ?? t.end);
  }
  return false;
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

/** The trees whose rules a chain from `el` can read: each that reaches it or an element it is drawn in, outward. */
function scopesAlong(el: Element): StyleScope[] {
  const out = new Set<StyleScope>();
  for (let at: Element | null = el; at; at = composedParentOf(at)) for (const { tree } of reachesOf(at)) out.add(tree);
  return [...out];
}

/**
 * How a color came to be: the declaration that sets its property, then, for each `var()` that names, the winning
 * declaration of that custom property on the element or its nearest ancestor declaring it, and, for `currentColor`,
 * that of the `color` it stands for, until a value names neither. A forge override is a rule like any other. An element
 * is read under the stylesheets of its own tree, of each slot it is assigned to, and of the open shadow root it hosts,
 * and inherits through its slot or host. User-agent styles are not modeled: where the user agent sets an element's own
 * color, as for a link or a button, an inherited property's chain is that of the nearest ancestor an author rule
 * declares it on, and empty when none does. Reused while the element's computed value, its and its ancestors'
 * attributes, and the rules each tree applies stand as they were; an edit to one rule's declarations in place goes
 * unseen.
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
  const declaring: Declaring = (el, property) =>
    reachesOf(el).map((reach) => ({ reach, rules: indexes.get(reach.tree)?.(property) ?? [] }));
  const chain: ChainLink[] = [];
  const seen: { link: ChainLink; ink: Element | null }[] = [];
  /** `ink` is the element whose `color` a `currentColor` means where the value of `property` ends up. */
  const follow = (el: Element, property: string, ink: Element | null) => {
    const link = declarationOf(el, property, declaring);
    if (!link || seen.some((s) => s.link.element === link.element && s.link.property === property && s.ink === ink)) return;
    seen.push({ link, ink });
    chain.push(link);
    // In `color` itself the keyword is the inherited color.
    const inkHere = property === 'color' ? composedParentOf(link.element) : ink;
    for (const name of varRefs(link.declared)) follow(link.element, name, inkHere);
    if (inkHere && namesCurrentColor(link.declared)) follow(inkHere, 'color', null);
  };
  // The keyword is passed on as written, by inheritance and through a custom property, to the element painted.
  follow(at.element, at.property, at.element);
  return chain;
}
