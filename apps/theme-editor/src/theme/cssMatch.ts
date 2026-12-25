import { compareSpecificity, specificity, splitTopLevel, type Specificity } from '@weasel-js/svg';

/** An `@scope` with its selectors made whole. */
export interface Scope {
  readonly start: string | null;
  readonly end: string | null;
  /** The scoping root of an `@scope` naming no start: the parent of the element its stylesheet belongs to. */
  readonly host: Element;
}

/** What a block of declarations applies to: its selector made absolute, inside every scope it sits in, outermost first. */
export interface Target {
  readonly selector: string;
  readonly scopes: readonly Scope[];
}

/** How strongly a block applies to an element. */
export interface Match {
  readonly specificity: Specificity;
  /** Generations up to the innermost scoping root: `Infinity` outside any `@scope`. */
  readonly distance: number;
}

/** A selector's trailing pseudo-element, `::before` or the legacy `:before`. */
const PSEUDO_ELEMENT = /(?:::([\w-]+)|:(before|after|first-line|first-letter))$/i;

/** `selector` split into the element it selects and the pseudo-element of it, as `::name`, or null for the element itself.
 *  A pseudo-element after a combinator (`.preview ::before`) belongs to any element there, so its host is `.preview *`. */
export function pseudoSplit(selector: string): { readonly host: string; readonly pseudo: string | null } {
  const s = selector.trim();
  const m = PSEUDO_ELEMENT.exec(s);
  if (!m) return { host: s, pseudo: null };
  const before = s.slice(0, m.index);
  const host = before.trim();
  return { host: host === '' || /[\s>+~]$/.test(before) ? `${host} *`.trim() : host, pseudo: `::${(m[1] ?? m[2]).toLowerCase()}` };
}

/** The pseudo-elements a selector list's branches name. */
export const pseudosIn = (selector: string): Set<string> => new Set(splitTopLevel(selector, ',').flatMap((s) => pseudoSplit(s).pseudo ?? []));

/** Whether `el` matches `selector` with `:scope` standing for `root`. */
function matchesIn(el: Element, selector: string, root: Element): boolean {
  try {
    // `matches` takes the element itself for `:scope`; only a query from the root names the root.
    if (el === root || !selector.includes(':scope')) return el.matches(selector);
    return root.contains(el) && Array.from(root.querySelectorAll(selector)).includes(el);
  } catch {
    // A selector this engine cannot parse matches no element.
    return false;
  }
}

/** `el` and its ancestors, nearest first, up to `last`. */
function* ancestry(el: Element, last?: Element): Generator<Element> {
  for (let at: Element | null = el; at; at = at === last ? null : at.parentElement) yield at;
}

const isPastLimit = (el: Element, root: Element, end: string | null) =>
  end !== null && Array.from(ancestry(el, root)).some((at) => matchesIn(at, end, root));

/** The roots the innermost of `scopes` holds `el` from, nearest first, where every scope around it holds `el` too. */
function* rootsOf(el: Element, scopes: readonly Scope[]): Generator<Element> {
  const scope = scopes.at(-1);
  if (!scope) return;
  const outer = scopes.slice(0, -1);
  const around = outer.length > 0 ? Array.from(rootsOf(el, outer)) : [el.ownerDocument.documentElement];
  for (const at of ancestry(el)) {
    const { start } = scope;
    const opens = around.some((root) => root.contains(at) && (start === null ? at === scope.host : matchesIn(at, start, root)));
    if (opens && !isPastLimit(el, at, scope.end)) yield at;
  }
}

/** Compares two matches as the cascade does past importance and layers: specificity, then the nearer scoping root. */
export const compareMatch = (a: Match, b: Match): number =>
  compareSpecificity(a.specificity, b.specificity) || (a.distance === b.distance ? 0 : b.distance - a.distance);

/** How strongly the strongest branch of `target` selecting `el` (or its `pseudo` element) applies, or null when none does. */
export function matching(el: Element, { selector, scopes }: Target, pseudo: string | null = null): Match | null {
  const scoped = scopes.length > 0;
  const roots = scoped ? Array.from(rootsOf(el, scopes)) : [el.ownerDocument.documentElement];
  let best: Match | null = null;
  for (const one of roots.length > 0 ? splitTopLevel(selector, ',') : []) {
    const split = pseudoSplit(one);
    if (split.pseudo !== pseudo) continue;
    const root = roots.find((r) => matchesIn(el, split.host, r));
    if (!root) continue;
    const got = { specificity: specificity(one.trim()), distance: scoped ? Array.from(ancestry(el, root)).length - 1 : Number.POSITIVE_INFINITY };
    if (best === null || compareMatch(got, best) > 0) best = got;
  }
  return best;
}
