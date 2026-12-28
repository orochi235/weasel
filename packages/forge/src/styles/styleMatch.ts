import { closeOf, compareSpecificity, cssTokens, isDelim, type Specificity, specificity, splitTopLevel, tokenAt } from '@weasel-js/svg';
import { type Scope, scopeOf, type StyleScope, type Target } from './styleRules';

/** How strongly a rule applies to an element. */
export interface Match {
  readonly specificity: Specificity;
  /** Generations up to the innermost scoping root: `Infinity` outside any `@scope`. */
  readonly distance: number;
}

/** A tree whose rules can apply to an element: `slot` is the one in it the element is drawn in, null for the element's
 *  own tree and for the one it hosts. */
export interface Reach {
  readonly tree: StyleScope;
  readonly slot: HTMLSlotElement | null;
  readonly keepUnknown?: boolean;
}

/**
 * The trees whose rules can apply to `el`, outermost first: its own, that of each slot it is assigned to, and the open
 * shadow root it hosts. A slot in a shadow tree is itself no `::slotted()`: what it holds is.
 */
export function reachesOf(el: Element): Reach[] {
  const tree = scopeOf(el);
  const out: Reach[] = [{ tree, slot: null }];
  const holds = el.localName === 'slot' && hostOf(tree) !== null;
  for (let slot = holds ? null : el.assignedSlot; slot; slot = slot.assignedSlot) out.push({ tree: scopeOf(slot), slot });
  if (el.shadowRoot) out.push({ tree: el.shadowRoot, slot: null });
  return out;
}

const hostOf = (tree: StyleScope): Element | null => ('host' in tree ? tree.host : null);

/** The branches of `list`, each without the space around it. */
const branchesOf = (list: string) => splitTopLevel(list, ',').map((s) => s.trim());

/** The functions a shadow tree's rules can test its host with. */
const HOST_TESTS: ReadonlyMap<string, (host: Element, arg: string) => boolean> = new Map([
  ['host', (host, arg) => host.matches(arg)],
  [
    'host-context',
    (host, arg) => {
      for (let at: Element | null = host; at; at = at.parentElement ?? hostOf(scopeOf(at))) if (at.matches(arg)) return true;
      return false;
    },
  ],
  ['is', (host, arg) => matchesHost(host, arg)],
  ['where', (host, arg) => matchesHost(host, arg)],
  // The host is featureless inside its tree: `:not(.a)` is no more true of it than `.a` is.
  ['not', (host, arg) => branchesOf(arg).every((s) => /^:host\b/i.test(s)) && !matchesHost(host, arg)],
]);

/** Whether `host` matches `selector` from inside its own shadow tree, where only `:host` and its kin see it. `matches`
 *  answers from outside, where none of them do. */
function matchesHost(host: Element, selector: string): boolean {
  return branchesOf(selector).some((s) => {
    let at = 0;
    while (at < s.length) {
      const name = isDelim(tokenAt(s, at), ':') ? tokenAt(s, at + 1) : null;
      const close = name?.kind === 'function' ? closeOf(s, name.start) : null;
      if (name && close !== null) {
        if (!HOST_TESTS.get(name.value.toLowerCase())?.(host, s.slice(name.end, close - 1))) return false;
        at = close;
      } else if (name?.kind === 'ident' && name.value.toLowerCase() === 'host') at = name.end;
      else return false;
    }
    return at > 0;
  });
}

/** `selector` with `:scope` written as `:host`, which is what it stands for where the host is the scoping root. */
function scopeAsHost(selector: string): string {
  let out = '';
  let from = 0;
  let colon = -1;
  for (const token of cssTokens(selector)) {
    if (token.kind === 'ident' && token.value.toLowerCase() === 'scope' && colon === token.start) {
      out += `${selector.slice(from, token.start)}host`;
      from = token.end;
    }
    colon = isDelim(token, ':') ? token.end : -1;
  }
  return out + selector.slice(from);
}

/** Whether `el`, in `tree` or hosting it, matches `selector` with `:scope` standing for `root`: nothing, where null. */
function matchesIn(el: Element, selector: string, root: Element | null, tree: StyleScope, keepUnknown = false): boolean {
  const host = hostOf(tree);
  try {
    if (el === host) return root === null ? matchesHost(el, selector) : root === host && branchesOf(selector).includes(':scope');
    // `matches` takes the element itself for `:scope`; only a query from the root names the root.
    if (el === root || !selector.includes(':scope')) return el.matches(selector);
    if (root === null) return false;
    // A query from the host sees its light tree, not the shadow one.
    if (root === host) return el.matches(scopeAsHost(selector));
    return root.contains(el) && Array.from(root.querySelectorAll(selector)).includes(el);
  } catch {
    return keepUnknown;
  }
}

/** A branch ending in `::slotted()`: what selects the slot, and what selects the element in it. */
function slottedOf(branch: string): { slot: string; element: string } | null {
  const at = branch.search(/::slotted\(/i);
  const name = at < 0 ? null : tokenAt(branch, at + 2);
  if (!name || closeOf(branch, name.start) !== branch.length) return null;
  const before = branch.slice(0, at);
  return { slot: /(?:^|[\s>+~])$/.test(before) ? `${before}*` : before, element: branch.slice(name.end, -1) };
}

/** Whether `el` matches one branch of a rule of `reach.tree`, with `:scope` standing for `root`. */
function matchesBranch(el: Element, branch: string, root: Element | null, { tree, slot, keepUnknown }: Reach): boolean {
  if (!slot) return matchesIn(el, branch, root, tree, keepUnknown);
  const parts = slottedOf(branch);
  return parts !== null && matchesIn(slot, parts.slot, null, tree) && matchesIn(el, parts.element, null, scopeOf(el));
}

/** `el` and its ancestors, nearest first, out to `tree`'s host and no further than `last`. */
function* ancestry(el: Element, tree: StyleScope, last?: Element | null): Generator<Element> {
  const host = hostOf(tree);
  for (let at: Element | null = el; at; at = at === last || at === host ? null : (at.parentElement ?? (at.parentNode === tree ? host : null))) {
    yield at;
  }
}

const isPastLimit = (el: Element, root: Element, end: string | null, tree: StyleScope) =>
  end !== null && Array.from(ancestry(el, tree, root)).some((at) => matchesIn(at, end, root, tree));

/** The root every scope of `tree` sits in; a shadow tree's is no element, so `:scope` there names nothing. */
const outermostOf = (tree: StyleScope): Element | null => ('documentElement' in tree ? tree.documentElement : null);

/**
 * The roots the innermost of `scopes` holds `el` from, nearest first, where every scope around it holds `el` too.
 * Chromium holds a slotted element by its own ancestors, so of a shadow tree's scopes only one rooted at the host does.
 */
function* rootsOf(el: Element, scopes: readonly Scope[], reach: Reach): Generator<Element> {
  const scope = scopes.at(-1);
  if (!scope) return;
  const { tree, slot } = reach;
  const host = hostOf(tree);
  const outer = scopes.slice(0, -1);
  const around = outer.length > 0 ? Array.from(rootsOf(el, outer, reach)) : [outermostOf(tree)];
  const { start, end } = scope;
  for (const at of ancestry(el, tree)) {
    const opens = around.some((root) => {
      if (root !== null && root !== host && !root.contains(at)) return false;
      return start === null ? at === scope.host : !slot && matchesIn(at, start, root, tree, reach.keepUnknown);
    });
    if (opens && !isPastLimit(el, at, end, tree)) yield at;
  }
}

/** Compares two matches as the cascade does past importance and tree: specificity, then the nearer scoping root. */
export const compareMatch = (a: Match, b: Match): number =>
  compareSpecificity(a.specificity, b.specificity) || (a.distance === b.distance ? 0 : b.distance - a.distance);

/** How strongly the strongest branch of `target`, a rule of `reach.tree`, that `el` matches applies to it, or null when
 *  none does. */
export function matching(el: Element, { selector, scopes }: Target, reach: Reach): Match | null {
  const scoped = scopes.length > 0;
  const roots = scoped ? Array.from(rootsOf(el, scopes, reach)) : [outermostOf(reach.tree)];
  let best: Match | null = null;
  for (const one of roots.length > 0 ? branchesOf(selector) : []) {
    const root = roots.find((r) => matchesBranch(el, one, r, reach));
    if (root === undefined) continue;
    const distance = scoped ? Array.from(ancestry(el, reach.tree, root)).length - 1 : Number.POSITIVE_INFINITY;
    const got = { specificity: specificity(one), distance };
    if (best === null || compareMatch(got, best) > 0) best = got;
  }
  return best;
}
