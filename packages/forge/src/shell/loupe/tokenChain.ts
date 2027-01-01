import { composedParentOf } from '@weasel-js/gestures';
import { createPart, getOwn } from '@weasel-js/registry';
import { agrees, defers, inherits, keywordOf, passedDown, substituted } from './computedValue';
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

function declaredIn(style: CSSStyleDeclaration, property: string): { value: string; important: boolean } | null {
  for (const name of [property, ...(getOwn(SHORTHANDS, property) ?? [])]) {
    const value = style.getPropertyValue(name).trim();
    if (value) return { value, important: style.getPropertyPriority(name) === 'important' };
  }
  return null;
}

/** A rule that declares a property. Its text is read when it is asked for, as an edit in place changes it. */
interface Declared {
  readonly rule: StyleRule;
  readonly target: Target;
}

/** The rules of `rules` declaring each property asked about, found once per property. */
function createDeclaredIndex(rules: readonly StyleRule[]): (property: string) => readonly Declared[] {
  const index = new Map<string, Declared[]>();
  return (property) => {
    let got = index.get(property);
    if (!got) {
      got = rules.filter((rule) => declaredIn(rule.style, property)).map((rule) => ({ rule, target: targetOf(rule) }));
      index.set(property, got);
    }
    return got;
  };
}

/** The rules declaring `property` in each tree that reaches `el`, its own tree first. */
type Declaring = (el: Element, property: string) => readonly { readonly reach: Reach; readonly rules: readonly Declared[] }[];

/** A declaration that applies to the element, or may, where it is tentative. */
interface Applied {
  readonly selector: string;
  readonly value: string;
  readonly important: boolean;
  /** Null for the element's own style, which is above every rule of its tree. */
  readonly match: Match | null;
  /** Its tree's place among those reaching the element, outermost first. */
  readonly depth: number;
  readonly layerRank: number;
  readonly tentative: boolean;
}

/** Orders declarations strongest first, those alike keeping their order: by importance, then the outer tree, or the inner
 *  one where both are important, then the element's own style, then layer, then specificity and the nearest `@scope` root. */
function byStrength(a: Applied, b: Applied): number {
  if (a.important !== b.important) return a.important ? -1 : 1;
  const way = a.important ? -1 : 1;
  if (a.depth !== b.depth) return (a.depth - b.depth) * way;
  if (a.match === null || b.match === null) return a.match === b.match ? 0 : a.match === null ? -1 : 1;
  return (b.layerRank - a.layerRank) * way || compareMatch(b.match, a.match);
}

/** Every declaration of `property` that applies to `el`, or may, strongest first. */
function appliedTo(el: Element, property: string, declaring: Declaring): Applied[] {
  const out: Applied[] = [];
  for (const [depth, { reach, rules }] of declaring(el, property).entries()) {
    for (const { rule, target } of rules) {
      const declared = declaredIn(rule.style, property);
      const match = declared && matching(el, target, reach);
      if (match) out.push({ ...declared, selector: target.selector, match, depth, layerRank: rule.layerRank, tentative: rule.tentative });
    }
  }
  const { style } = el as Element & { style?: CSSStyleDeclaration };
  const own = style ? declaredIn(style, property) : null;
  if (own) out.push({ ...own, selector: INLINE, match: null, depth: 0, layerRank: Number.POSITIVE_INFINITY, tentative: false });
  // Of two alike, the later in source order wins.
  return out.reverse().sort(byStrength);
}

/**
 * The declaration that gives `el` its computed `property`: the strongest that comes to that value, one that may not apply
 * (in an `@container`) yielding to one that does. A strongest one whose value cannot be told stands, and so does the
 * strongest of all where none agrees, as while a transition runs.
 */
function winning(el: Element, property: string, declaring: Declaring): ChainLink | null {
  const link = ({ value, selector }: Applied): ChainLink => ({ property, declared: value, selector, element: el });
  const reverted = new Set<string>();
  const layerOf = (a: Applied) => `${a.depth} ${a.layerRank}`;
  let likely: Applied | null = null;
  let possible: Applied | null = null;
  let strongest: Applied | null = null;
  for (const applied of appliedTo(el, property, declaring)) {
    if (reverted.has(layerOf(applied))) continue;
    if (keywordOf(applied.value) === 'revert-layer') {
      if (!applied.tentative) reverted.add(layerOf(applied));
      continue;
    }
    const agreed = agrees(el, property, applied.value);
    if (!applied.tentative) {
      if (agreed) return link(applied);
      if (agreed === null) return link(likely ?? applied);
      strongest ??= applied;
    } else if (agreed) likely ??= applied;
    else if (agreed === null) possible ??= applied;
  }
  const best = likely ?? possible ?? strongest;
  return best && link(best);
}

/**
 * The winning declaration of `property` on `el`, or, for an inherited property, on the nearest ancestor that has one, as it
 * is drawn: out through a slot or a shadow root to its host. None where an element on the way holds a value its parent
 * does not pass down, as a link's own color or a registered property that does not inherit.
 */
function declarationOf(el: Element, property: string, declaring: Declaring): ChainLink | null {
  for (let at: Element | null = el; at; at = composedParentOf(at)) {
    const link = winning(at, property, declaring);
    if (link) return link;
    if (!inherits(property) || !passedDown(at, property)) return null;
  }
  return null;
}

interface Held {
  readonly value: string;
  readonly rules: readonly StyleRule[];
  readonly declaring: Declaring;
}

const held = createPart((_el: Element) => new Map<string, Held>());

/** Whether both walks found the same rules in the same order. A rule added, replaced, or moved is another object,
 *  and one whose sheet or condition stopped applying is not there. */
const sameRules = (a: readonly StyleRule[], b: readonly StyleRule[]) =>
  a.length === b.length && a.every((r, i) => r.rule === b[i]?.rule && r.layerRank === b[i]?.layerRank);

/** The trees whose rules a chain from `el` can read: each that reaches it or an element it is drawn in, outward. */
function scopesAlong(el: Element): StyleScope[] {
  const out = new Set<StyleScope>();
  for (let at: Element | null = el; at; at = composedParentOf(at)) for (const { tree } of reachesOf(at)) out.add(tree);
  return [...out];
}

/** Which rules declare each property, kept while the color stands and the same rules apply: finding them asks every rule
 *  of every sheet, while which of them wins is asked of a few, and can change with a hover no attribute shows. */
function declaringFor({ element, property, value }: ColorAt): Declaring {
  const byScope = scopesAlong(element).map((scope) => [scope, styleRulesOf(scope)] as const);
  const rules = byScope.flatMap(([, of]) => of);
  const was = held(element).get(property);
  if (was?.value === value && sameRules(was.rules, rules)) return was.declaring;
  const indexes = new Map(byScope.map(([scope, of]) => [scope, createDeclaredIndex(of)] as const));
  const declaring: Declaring = (el, name) => reachesOf(el).map((reach) => ({ reach, rules: indexes.get(reach.tree)?.(name) ?? [] }));
  held(element).set(property, { value, rules, declaring });
  return declaring;
}

/**
 * How a color came to be: the declaration that sets its property, then, for each `var()` branch that supplies its value,
 * the declaration of that custom property on the element or its nearest ancestor declaring it, and, for `currentColor`,
 * that of the `color` it stands for, until a value names neither. One that takes the parent's value, as `inherit` does, is
 * followed to the parent's. Each declaration is the one that comes to the value the browser computed, the cascade deciding
 * between several that do. A forge override is a rule like any other. An element is read under the stylesheets of its own
 * tree, of each slot it is assigned to, and of the open shadow root it hosts, and inherits through its slot or host. Where
 * the user agent sets an element's own color, as for a link or a button, the chain is empty. A declaration added in place
 * to a rule that had none of that property goes unseen while the color stands.
 */
export function tokenChain(at: ColorAt): readonly ChainLink[] {
  const declaring = declaringFor(at);
  const chain: ChainLink[] = [];
  const seen: { link: ChainLink; ink: Element | null }[] = [];
  /** `ink` is the element whose `color` a `currentColor` means where the value of `property` ends up. */
  const follow = (el: Element, property: string, ink: Element | null) => {
    const link = declarationOf(el, property, declaring);
    if (!link || seen.some((s) => s.link.element === link.element && s.link.property === property && s.ink === ink)) return;
    seen.push({ link, ink });
    chain.push(link);
    const { element, declared } = link;
    const parent = composedParentOf(element);
    if (defers(element, property, declared)) {
      if (parent && passedDown(element, property)) follow(parent, property, ink);
      return;
    }
    const value = substituted(element, declared);
    if (!value) return;
    // In `color` itself the keyword is the inherited color.
    const inkHere = property === 'color' ? parent : ink;
    for (const name of value.names) follow(element, name, inkHere);
    if (inkHere && value.currentColor) follow(inkHere, 'color', null);
  };
  // The keyword is passed on as written, by inheritance and through a custom property, to the element painted.
  follow(at.element, at.property, at.element);
  return chain;
}
