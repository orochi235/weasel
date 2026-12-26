import { compareSpecificity, type Specificity, specificity, splitTopLevel } from '@weasel-js/svg';
import { cssRulesOf, sheetsOf } from '../../frame/cssVarUse';

const STYLE_RULE = 1;
/** The type of every rule newer than the numbered ones; a keyframe and a font face, which hold a `style` too, have their own. */
const NESTED_DECLARATIONS = 0;

/** The block a rule sits in, which its selector is relative to: a style rule it nests in, or an `@scope`. */
type Block =
  | { readonly kind: 'style'; readonly rule: CSSStyleRule; readonly within: Block | null }
  | {
      readonly kind: 'scope';
      readonly rule: Pick<CSSScopeRule, 'start' | 'end'>;
      readonly within: Block | null;
      /** The scoping root of an `@scope` naming none: what its stylesheet's element stands in. */
      readonly host: Element;
    };

/** One block of declarations a document applies, as the CSSOM holds it. */
export interface StyleRule {
  /** The same object for as long as the rule stands. */
  readonly rule: CSSRule;
  readonly style: CSSStyleDeclaration;
  /** Absent for the declarations of the block around them, written after a rule nested in it. */
  readonly selector?: string;
  readonly within: Block | null;
}

/** An `@scope` with its selectors made whole. */
interface Scope {
  readonly start: string | null;
  readonly end: string | null;
  readonly host: Element;
}

/** What a rule applies to: its selector, inside every scope it sits in, outermost first. */
export interface Target {
  readonly selector: string;
  readonly scopes: readonly Scope[];
}

/** How strongly a rule applies to an element. */
export interface Match {
  readonly specificity: Specificity;
  /** Generations up to the innermost scoping root: `Infinity` outside any `@scope`. */
  readonly distance: number;
}

/** Whether a media list, a sheet's own or a rule's, holds where `doc` is shown. An empty or absent one holds. */
function mediaHolds(media: MediaList | null | undefined, doc: Document): boolean {
  return !media?.mediaText || !doc.defaultView || doc.defaultView.matchMedia(media.mediaText).matches;
}

/** Whether a grouping rule's condition holds where `doc` is shown. `@container` and `@layer` are taken as holding. */
function applies(rule: CSSRule, doc: Document): boolean {
  if (!mediaHolds((rule as CSSRule & { media?: MediaList }).media, doc)) return false;
  if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) return CSS.supports(rule.conditionText);
  return true;
}

const isScope = (rule: CSSRule): rule is CSSScopeRule => 'start' in rule && 'end' in rule;

function collect(rules: CSSRuleList, doc: Document, host: Element, into: StyleRule[], within: Block | null = null): void {
  for (const rule of Array.from(rules)) {
    if (!applies(rule, doc)) continue;
    const imported = (rule as CSSRule & { styleSheet?: CSSStyleSheet | null }).styleSheet;
    if (imported) {
      const inner = cssRulesOf(imported);
      if (inner) collect(inner, doc, host, into);
      continue;
    }
    const children = (rule as CSSRule & { cssRules?: CSSRuleList }).cssRules;
    if (rule.type === STYLE_RULE) {
      const own = rule as CSSStyleRule;
      into.push({ rule, style: own.style, selector: own.selectorText, within });
      if (children) collect(children, doc, host, into, { kind: 'style', rule: own, within });
    } else if (children) {
      collect(children, doc, host, into, isScope(rule) ? { kind: 'scope', rule, within, host } : within);
    } else if (within && rule.type === NESTED_DECLARATIONS) {
      // Declarations written after a nested rule (`CSSNestedDeclarations`) are the block's around them.
      const { style } = rule as CSSRule & { style?: CSSStyleDeclaration };
      if (style) into.push({ rule, style, within });
    }
  }
}

/** A tree stylesheets apply in: a document, or a shadow root, whose elements the document's rules do not reach. */
export type StyleScope = Document | ShadowRoot;

/** The tree whose stylesheets apply to `el`. */
export function scopeOf(el: Element): StyleScope {
  const root = el.getRootNode();
  return root.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root ? (root as ShadowRoot) : el.ownerDocument;
}

/** Every block of declarations `scope` applies to its own elements, in source order. */
export function styleRulesOf(scope: StyleScope): StyleRule[] {
  const doc = scope.nodeType === Node.DOCUMENT_NODE ? (scope as Document) : (scope as ShadowRoot).ownerDocument;
  const top = scope.nodeType === Node.DOCUMENT_NODE ? doc.documentElement : (scope as ShadowRoot).host;
  const out: StyleRule[] = [];
  for (const sheet of sheetsOf(scope)) {
    if (!mediaHolds(sheet.media, doc)) continue;
    const rules = cssRulesOf(sheet);
    if (rules) collect(rules, doc, sheet.ownerNode?.parentElement ?? top, out);
  }
  return out;
}

/** What `&` stands for in a scope's own rules, and what they are relative to; it adds no specificity. */
const SCOPING_ROOT = ':where(:scope)';
const RELATIVE = /^\s*[>+~]/;

/** What `block`'s own declarations apply to. */
const selectorOf = (block: Block): string => (block.kind === 'scope' ? SCOPING_ROOT : nest(block.rule.selectorText, block.within));

/** What `&` stands for directly inside `block`. */
const parentOf = (block: Block): string => (block.kind === 'scope' ? SCOPING_ROOT : `:is(${selectorOf(block)})`);

/** `selector` with `&` replaced by `parent`, and each branch opening on a combinator made relative to it. */
const absolute = (selector: string, parent: string) =>
  splitTopLevel(selector, ',')
    .map((s) => (RELATIVE.test(s) ? `${parent} ` : '') + s.trim().replaceAll('&', parent));

/** A selector made whole inside `block`: nested in a style rule, a branch without `&` is a descendant of its parent's. */
function nest(selector: string, block: Block | null): string {
  if (!block) return selector;
  const parent = parentOf(block);
  if (block.kind === 'scope') return absolute(selector, parent).join(', ');
  return splitTopLevel(selector, ',')
    .map((s) => (s.includes('&') ? s.replaceAll('&', parent) : `${parent} ${s.trim()}`))
    .join(', ');
}

function scopesOf(block: Block | null): Scope[] {
  if (!block) return [];
  const outer = scopesOf(block.within);
  if (block.kind === 'style') return outer;
  const { start, end } = block.rule;
  return [
    ...outer,
    {
      start: start && (block.within ? absolute(start, parentOf(block.within)).join(', ') : start),
      end: end && absolute(end, SCOPING_ROOT).join(', '),
      host: block.host,
    },
  ];
}

export function targetOf({ selector, within }: StyleRule): Target {
  return { selector: selector === undefined && within ? selectorOf(within) : nest(selector ?? '', within), scopes: scopesOf(within) };
}

/** Whether `el` matches `selector` with `:scope` standing for `root`. */
function matchesIn(el: Element, selector: string, root: Element): boolean {
  try {
    // `matches` takes the element itself for `:scope`; only a query from the root names the root.
    if (el === root || !selector.includes(':scope')) return el.matches(selector);
    return root.contains(el) && Array.from(root.querySelectorAll(selector)).includes(el);
  } catch {
    // A pseudo-element, or a selector this engine cannot query, matches no element.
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

/** Compares two matches as the cascade does past importance: specificity, then the nearer scoping root. */
export const compareMatch = (a: Match, b: Match): number =>
  compareSpecificity(a.specificity, b.specificity) || (a.distance === b.distance ? 0 : b.distance - a.distance);

/** How strongly the strongest branch of `target` that `el` matches applies to it, or null when none does. */
export function matching(el: Element, { selector, scopes }: Target): Match | null {
  const scoped = scopes.length > 0;
  const roots = scoped ? Array.from(rootsOf(el, scopes)) : [el.ownerDocument.documentElement];
  let best: Match | null = null;
  for (const one of roots.length > 0 ? splitTopLevel(selector, ',') : []) {
    const root = roots.find((r) => matchesIn(el, one, r));
    if (!root) continue;
    const got = { specificity: specificity(one.trim()), distance: scoped ? Array.from(ancestry(el, root)).length - 1 : Number.POSITIVE_INFINITY };
    if (best === null || compareMatch(got, best) > 0) best = got;
  }
  return best;
}
