import { CascadeLayers } from '@weasel-js/svg';
import { cssRulesOf, sheetsOf } from './styleSheets';
import { nestedSelector } from './nestedSelector';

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
  /** Its cascade layer's rank in its tree for normal declarations, the higher winning; for important ones, the lower. */
  readonly layerRank: number;
  /** Inside an `@container`, whose query this does not answer: whether it applies is not known. */
  readonly tentative: boolean;
}

/** An `@scope` with its selectors made whole. */
export interface Scope {
  readonly start: string | null;
  readonly end: string | null;
  readonly host: Element;
}

/** What a rule applies to: its selector, inside every scope it sits in, outermost first. */
export interface Target {
  readonly selector: string;
  readonly scopes: readonly Scope[];
}

/** Whether a media list, a sheet's own or a rule's, holds where `doc` is shown. An empty or absent one holds. */
function mediaHolds(media: MediaList | null | undefined, doc: Document): boolean {
  return !media?.mediaText || !doc.defaultView || doc.defaultView.matchMedia(media.mediaText).matches;
}

const isContainer = (rule: CSSRule) => typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule;

/** Whether a grouping rule's condition holds where `doc` is shown. `@container` is taken as holding, and
 *  `@starting-style`, which styles only a transition's first frame, as not. */
function applies(rule: CSSRule, doc: Document): boolean {
  if (typeof CSSStartingStyleRule !== 'undefined' && rule instanceof CSSStartingStyleRule) return false;
  if (!mediaHolds((rule as CSSRule & { media?: MediaList }).media, doc)) return false;
  if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) return CSS.supports(rule.conditionText);
  return true;
}

const isScope = (rule: CSSRule): rule is CSSScopeRule => 'start' in rule && 'end' in rule;

interface RuleScan {
  readonly doc: Document;
  readonly out: (Omit<StyleRule, 'layerRank'> & { readonly layer: string })[];
  readonly layers: CascadeLayers;
  readonly allConditions?: boolean;
  readonly keyframes?: (rule: CSSKeyframesRule) => void;
}

/** Where a rule being read sits. */
interface Place {
  readonly host: Element;
  readonly within: Block | null;
  /** The cascade layer's full name; `''` is unlayered. */
  readonly layer: string;
  readonly tentative: boolean;
}

/** The layer `rule`'s own rules go in: a block's or an import's it names, one of its own where it is anonymous, or else
 *  the one around it. A statement only orders the layers it names. */
function layerIn(rule: CSSRule, layer: string, layers: CascadeLayers): string {
  if (typeof CSSLayerStatementRule !== 'undefined' && rule instanceof CSSLayerStatementRule) {
    for (const name of Array.from(rule.nameList)) layers.declare(layer, name);
    return layer;
  }
  const block = typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule;
  const name = block ? rule.name : (rule as CSSRule & { layerName?: string | null }).layerName;
  if (name == null) return layer;
  return name === '' ? layers.declareAnonymous(layer) : layers.declare(layer, name);
}

function collect(rules: CSSRuleList, place: Place, scan: RuleScan): void {
  const { host, within, tentative } = place;
  for (const rule of Array.from(rules)) {
    if (!scan.allConditions && !applies(rule, scan.doc)) continue;
    const layer = layerIn(rule, place.layer, scan.layers);
    const imported = (rule as CSSRule & { styleSheet?: CSSStyleSheet | null }).styleSheet;
    if (imported) {
      const inner = cssRulesOf(imported);
      if (inner) collect(inner, { host: imported.ownerNode?.parentElement ?? host, within: null, layer, tentative }, scan);
      continue;
    }
    const children = (rule as CSSRule & { cssRules?: CSSRuleList }).cssRules;
    if (rule.type === 7) {
      scan.keyframes?.(rule as CSSKeyframesRule);
    } else if (rule.type === STYLE_RULE) {
      const own = rule as CSSStyleRule;
      scan.out.push({ rule, style: own.style, selector: own.selectorText, within, layer, tentative });
      if (children) collect(children, { ...place, within: { kind: 'style', rule: own, within } }, scan);
    } else if (children) {
      collect(children, {
        host,
        within: isScope(rule) ? { kind: 'scope', rule, within, host } : within,
        layer,
        tentative: tentative || isContainer(rule),
      }, scan);
    } else if (within && rule.type === NESTED_DECLARATIONS) {
      // Declarations written after a nested rule (`CSSNestedDeclarations`) are the block's around them.
      const { style } = rule as CSSRule & { style?: CSSStyleDeclaration };
      if (style) scan.out.push({ rule, style, within, layer, tentative });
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
export function styleRulesOf(scope: StyleScope, options?: Pick<RuleScan, 'allConditions' | 'keyframes'>): StyleRule[] {
  const doc = scope.nodeType === Node.DOCUMENT_NODE ? (scope as Document) : (scope as ShadowRoot).ownerDocument;
  const top = scope.nodeType === Node.DOCUMENT_NODE ? doc.documentElement : (scope as ShadowRoot).host;
  const scan: RuleScan = { doc, out: [], layers: new CascadeLayers(), ...options };
  for (const sheet of sheetsOf(scope)) {
    if (!scan.allConditions && !mediaHolds(sheet.media, doc)) continue;
    const rules = cssRulesOf(sheet);
    if (rules) collect(rules, { host: sheet.ownerNode?.parentElement ?? top, within: null, layer: '', tentative: false }, scan);
  }
  const ranks = scan.layers.ranks();
  return scan.out.map(({ layer, ...rule }) => ({ ...rule, layerRank: ranks.get(layer)! }));
}

/** What `&` stands for in a scope's own rules, and what they are relative to; it adds no specificity. */
const SCOPING_ROOT = ':where(:scope)';

/** What `block`'s own declarations apply to. */
const selectorOf = (block: Block): string => (block.kind === 'scope' ? SCOPING_ROOT : nest(block.rule.selectorText, block.within));

/** What `&` stands for directly inside `block`. */
const parentOf = (block: Block): string => (block.kind === 'scope' ? SCOPING_ROOT : `:is(${selectorOf(block)})`);

/** A selector made whole inside `block`. */
const nest = (selector: string, block: Block | null): string =>
  block ? nestedSelector(selector, parentOf(block), block.kind === 'style') : selector;

function scopesOf(block: Block | null): Scope[] {
  if (!block) return [];
  const outer = scopesOf(block.within);
  if (block.kind === 'style') return outer;
  const { start, end } = block.rule;
  return [
    ...outer,
    {
      start: start && (block.within ? nestedSelector(start, parentOf(block.within), false) : start),
      end: end && nestedSelector(end, SCOPING_ROOT, false),
      host: block.host,
    },
  ];
}

export function targetOf({ selector, within }: Pick<StyleRule, 'selector' | 'within'>): Target {
  return { selector: selector === undefined && within ? selectorOf(within) : nest(selector ?? '', within), scopes: scopesOf(within) };
}
