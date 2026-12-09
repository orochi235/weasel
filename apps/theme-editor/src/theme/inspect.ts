import { compareSpecificity, specificity, splitTopLevel, type Specificity } from '@weasel-js/svg';

const VAR = /^var\(\s*--([\w-]+)\s*/;
const STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
const IMPORTANT = /!\s*important\s*$/i;
const TOKEN = 'wzl-';

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    // A nested rule's `&` selector, or one the engine can't parse outside its context.
    return false;
  }
}

interface Declaration {
  readonly prop: string;
  readonly value: string;
  readonly important: boolean;
}

function declarationsOf(cssText: string): Declaration[] {
  return splitTopLevel(cssText, ';').flatMap((part) => {
    const colon = part.indexOf(':');
    if (colon < 0) return [];
    const value = part.slice(colon + 1);
    const important = IMPORTANT.test(value);
    return [{ prop: part.slice(0, colon).trim(), value: important ? value.replace(IMPORTANT, '') : value, important }];
  });
}

/** A selector's trailing pseudo-element, `::before` or the legacy `:before`. */
const PSEUDO_ELEMENT = /(?:::([\w-]+)|:(before|after|first-line|first-letter))$/i;

/** `selector` split into the element it selects and the pseudo-element of it, as `::name`, or null for the element itself. */
function pseudoSplit(selector: string): { readonly host: string; readonly pseudo: string | null } {
  const s = selector.trim();
  const m = PSEUDO_ELEMENT.exec(s);
  if (!m) return { host: s, pseudo: null };
  const host = s.slice(0, m.index).trim();
  return { host: host === '' || /[\s>+~]$/.test(host) ? `${host}*` : host, pseudo: `::${(m[1] ?? m[2]).toLowerCase()}` };
}

/** The pseudo-elements `selectorText`'s selectors name. */
const pseudosIn = (selectorText: string): Set<string> =>
  new Set(splitTopLevel(selectorText, ',').flatMap((s) => pseudoSplit(s).pseudo ?? []));

/** The specificity `rule` applies to `el` (or its `pseudo` element) with: its most specific selector that matches, or null when
 *  none does. */
function specificityAt(el: Element, selectorText: string, pseudo: string | null = null): Specificity | null {
  let best: Specificity | null = null;
  for (const selector of splitTopLevel(selectorText, ',')) {
    const split = pseudoSplit(selector);
    if (split.pseudo !== pseudo || !matches(el, split.host)) continue;
    const s = specificity(selector.trim());
    if (best === null || compareSpecificity(s, best) > 0) best = s;
  }
  return best;
}

interface Winner {
  readonly value: string;
  readonly important: boolean;
  readonly specificity: Specificity;
  readonly order: number;
  /** Inside a condition this cannot test (an `@container` query, an `@scope` limit): it never displaces a declaration known to apply. */
  readonly tentative: boolean;
}

/** A style attribute's rank: above any selector's specificity. */
const INLINE: Specificity = [Number.MAX_SAFE_INTEGER, 0, 0];

const beats = (a: Winner, b: Winner): boolean =>
  a.tentative !== b.tentative
    ? !a.tentative
    : a.important !== b.important
      ? a.important
      : compareSpecificity(a.specificity, b.specificity) > 0 || (compareSpecificity(a.specificity, b.specificity) === 0 && a.order > b.order);

/** Where the rules being visited apply: the elements their grouping rules let them reach, and whether that is known. */
interface Reach {
  readonly within: (el: Element) => boolean;
  readonly tentative: boolean;
}

const EVERYWHERE: Reach = { within: () => true, tentative: false };

const closestOrNull = (el: Element, selector: string): Element | null => {
  try {
    return el.closest(selector);
  } catch {
    return null;
  }
};

/** A `var()` in a value: the custom property it reads, and the fallback text that stands in when that property is unset. */
interface VarRef {
  readonly name: string;
  readonly fallback: string | null;
}

/** The outermost `var()`s in `value`; one nested in another's fallback is that fallback's own. */
function varsIn(value: string): VarRef[] {
  const s = value.replace(STRING, '');
  const refs: VarRef[] = [];
  for (let i = s.indexOf('var('); i >= 0; i = s.indexOf('var(', i)) {
    const m = VAR.exec(s.slice(i));
    let close = i + 4;
    for (let depth = 1; close < s.length; close++) {
      if (s[close] === '(') depth++;
      else if (s[close] === ')' && --depth === 0) break;
    }
    if (m) {
      const after = i + m[0].length;
      refs.push({ name: m[1], fallback: s[after] === ',' ? s.slice(after + 1, close) : null });
    }
    i = m ? close + 1 : i + 4;
  }
  return refs;
}

/**
 * Every `--wzl-*` token read by a stylesheet or style attribute declaration in force on `target` or an element between it and `root` (exclusive), in
 * the order the rules appear. Only the declaration the cascade picks for each element and property counts. A custom property
 * counts only through a property that reads it, as a component's `--btn-radius: var(--wzl-button-radius)` does through
 * `border-radius: var(--btn-radius)`, and holds what its nearest declaration on that element or an ancestor gives it.
 * A `var()`'s fallback counts only when its property is unset: declared on none of those elements and, for a token,
 * not one `defined` says the theme sets.
 */
export function tokensReadAt(target: Element, root: Element, sheets: Iterable<CSSStyleSheet>, defined: (token: string) => boolean = () => true): string[] {
  const chain: Element[] = [];
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) chain.push(el);
  const winners = chain.map(() => new Map<string, Winner>());
  const pseudos = new Map<string, Map<string, Winner>>();
  let order = 0;
  const put = (held: Map<string, Winner>, declarations: readonly Declaration[], specificity: Specificity, tentative: boolean) => {
    for (const { prop, value, important } of declarations) {
      const next: Winner = { value, important, specificity, order: order++, tentative };
      const was = held.get(prop);
      if (!was || beats(next, was)) held.set(prop, next);
    }
  };
  // A media or supports rule, or a sheet imported for a media query, the page does not meet adds nothing; one this
  // environment cannot test counts.
  const view = target.ownerDocument.defaultView;
  const mediaMet = (media: MediaList): boolean => !media.mediaText || (view?.matchMedia?.(media.mediaText).matches ?? true);
  // `@starting-style` holds only a transition's first frame, never the steady state; an `@container` query cannot be
  // tested here, so what it holds counts only where nothing known to apply says otherwise; nor can an `@scope` limit.
  const reachOf = (rule: CSSRule, reach: Reach): Reach | null => {
    if (rule instanceof CSSMediaRule) return mediaMet(rule.media) ? reach : null;
    if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) return (view?.CSS?.supports?.(rule.conditionText) ?? true) ? reach : null;
    if (typeof CSSStartingStyleRule !== 'undefined' && rule instanceof CSSStartingStyleRule) return null;
    if (typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule) return { ...reach, tentative: true };
    if (typeof CSSScopeRule !== 'undefined' && rule instanceof CSSScopeRule) {
      const { start, end } = rule;
      if (start === null) return { ...reach, tentative: true };
      return { within: (el) => reach.within(el) && closestOrNull(el, start) !== null, tentative: reach.tentative || end !== null };
    }
    return reach;
  };
  function visit(rules: CSSRuleList, reach: Reach): void {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        const declarations = declarationsOf(rule.style.cssText);
        chain.forEach((el, i) => {
          if (!reach.within(el)) return;
          const at = specificityAt(el, rule.selectorText);
          if (at === null) return;
          put(winners[i], declarations, at, reach.tentative);
        });
        // The target's pseudo-elements are part of what was clicked; each has its own cascade, inheriting from the target.
        if (chain.length > 0 && reach.within(target)) {
          for (const pseudo of pseudosIn(rule.selectorText)) {
            const at = specificityAt(target, rule.selectorText, pseudo);
            if (at === null) continue;
            if (!pseudos.has(pseudo)) pseudos.set(pseudo, new Map());
            put(pseudos.get(pseudo)!, declarations, at, reach.tentative);
          }
        }
      }
      const nested = (rule as Partial<CSSGroupingRule>).cssRules;
      const inner = nested ? reachOf(rule, reach) : null;
      if (nested && inner) visit(nested, inner);
      // An imported sheet's rules hang off its own sheet, not the rule's cssRules.
      if (typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule && rule.styleSheet && mediaMet(rule.media)) visitSheet(rule.styleSheet, reach);
    }
  }
  function visitSheet(sheet: CSSStyleSheet, reach: Reach): void {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      // A cross-origin sheet refuses to be read.
      return;
    }
    visit(rules, reach);
  }
  for (const sheet of sheets) visitSheet(sheet, EVERYWHERE);
  // The style attribute outranks every selector; only an important stylesheet declaration beats one not important itself.
  chain.forEach((el, i) => put(winners[i], declarationsOf(el.getAttribute('style') ?? ''), INLINE, false));
  const seen = new Set<string>();
  const names = new Set<string>();
  // `layers` runs from the element that reads outward; a pseudo-element's starts with its own declarations, then the target's.
  const follow = (layers: readonly Map<string, Winner>[], tag: string, name: string, from: number) => {
    if (name.startsWith(TOKEN)) names.add(name.slice(TOKEN.length));
    const at = layers.findIndex((w, i) => i >= from && w.has(`--${name}`));
    if (at < 0 || seen.has(`${tag}${at}:${name}`)) return;
    seen.add(`${tag}${at}:${name}`);
    for (const ref of varsIn(layers[at].get(`--${name}`)!.value)) read(layers, tag, ref, at);
  };
  // A fallback stands in only for a property nothing sets: not on these elements, nor, for a token, by the theme.
  const isSet = (layers: readonly Map<string, Winner>[], name: string, from: number) =>
    layers.some((w, i) => i >= from && w.has(`--${name}`)) || (name.startsWith(TOKEN) && defined(name.slice(TOKEN.length)));
  const read = (layers: readonly Map<string, Winner>[], tag: string, ref: VarRef, from: number): void => {
    follow(layers, tag, ref.name, from);
    if (ref.fallback !== null && !isSet(layers, ref.name, from)) for (const next of varsIn(ref.fallback)) read(layers, tag, next, from);
  };
  const readsIn = (layers: readonly Map<string, Winner>[], tag: string, own: number) =>
    layers
      .slice(0, own)
      .flatMap((w, i) => [...w].filter(([prop]) => !prop.startsWith('--')).map(([, winner]) => ({ winner, i, layers, tag })));
  const reads = [
    ...readsIn(winners, '', winners.length),
    ...[...pseudos].flatMap(([pseudo, held]) => readsIn([held, ...winners], pseudo, 1)),
  ].sort((a, b) => a.winner.order - b.winner.order);
  for (const { winner, i, layers, tag } of reads) for (const ref of varsIn(winner.value)) read(layers, tag, ref, i);
  return [...names];
}

export function documentSheets(doc: Document = document): CSSStyleSheet[] {
  return [...Array.from(doc.styleSheets), ...(doc.adoptedStyleSheets ?? [])];
}
