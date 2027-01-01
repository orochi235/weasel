import { CascadeLayers, closerOf, isDelim, tokenAt } from '@weasel-js/svg';
import type { Scope, Target } from './cssMatch';
import { writtenIn } from './cssWritten';

/** One block of declarations a document's sheets hold: the CSSOM's text, or the source's where the CSSOM lost some. */
export interface Block {
  readonly target: Target;
  readonly cssText: string;
  /** The cascade layer's full name; `''` is unlayered. */
  readonly layer: string;
  /** Inside a condition this cannot test (an `@container` query): it never displaces a declaration known to apply. */
  readonly tentative: boolean;
}

/** An `@property` registration of a custom property. */
export interface Registration {
  readonly syntax: string;
  readonly inherits: boolean;
  /** The value it starts from; null where none is given, which only the universal syntax `*` allows. */
  readonly initialValue: string | null;
}

/** Every block the sheets apply, in source order, each layer's rank for normal declarations, higher winning, and each
 *  custom property an applying `@property` registers, by its name with `--`, the last registration winning. */
export interface Blocks {
  readonly blocks: readonly Block[];
  readonly layerRanks: ReadonlyMap<string, number>;
  readonly registered: ReadonlyMap<string, Registration>;
}

const STYLE_RULE = 1;
const KEYFRAMES_RULE = 7;
/** The type of every rule newer than the numbered ones, `CSSNestedDeclarations` among them. */
const NEWER_RULE = 0;

/** The block a rule sits in, which its selector is relative to: a style rule it nests in, or an `@scope`. */
type Context =
  | { readonly kind: 'style'; readonly selector: string; readonly within: Context | null }
  | { readonly kind: 'scope'; readonly scope: Scope; readonly within: Context | null };

/** What `&` stands for in a scope's own rules; it adds no specificity. */
const SCOPING_ROOT = ':where(:scope)';
/** What `&` stands for outside any style rule or scope: the scoping root, which in a document is its root element. */
const TOP_LEVEL_ROOT = ':root';
/** A selector list's top-level branches, each with the source spans of the `&` tokens it holds, wherever they nest, but
 *  never inside a string, an escape or an attribute selector, which tokenize as something else or sit between brackets. */
function branchesOf(selector: string): { readonly text: string; readonly start: number; readonly amps: readonly number[] }[] {
  const out: { text: string; start: number; amps: number[] }[] = [];
  let start = 0;
  let amps: number[] = [];
  const open: string[] = [];
  const end = (at: number) => out.push({ text: selector.slice(start, at), start, amps });
  for (let t = tokenAt(selector, 0); t; t = tokenAt(selector, t.end)) {
    const closer = closerOf(t);
    if (closer) open.push(closer);
    else if (open.length > 0 && isDelim(t, open[open.length - 1]!)) open.pop();
    else if (open.length === 0 && isDelim(t, ',')) {
      end(t.start);
      start = t.end;
      amps = [];
    } else if (isDelim(t, '&') && !open.includes(']')) amps.push(t.start);
  }
  end(selector.length);
  return out;
}

/** Whether a branch opens on a combinator, its first token past any space and comment being `>`, `+` or `~`. */
function opensOnCombinator(branch: string): boolean {
  for (let t = tokenAt(branch, 0); t; t = tokenAt(branch, t.end)) {
    if (t.kind === 'space' || t.kind === 'comment') continue;
    return isDelim(t, '>') || isDelim(t, '+') || isDelim(t, '~');
  }
  return false;
}

/**
 * `selector` made whole against `parent`: every `&` token becomes `parent`, a branch opening on a combinator is relative
 * to `parent` whether or not it also names `&`, and, where `descendant` holds (a style rule's nested rules), any other
 * branch without an `&` becomes a descendant of `parent`.
 */
export function nestedSelector(selector: string, parent: string, descendant: boolean): string {
  return branchesOf(selector)
    .map(({ text, start, amps }) => {
      let body = '';
      let at = 0;
      for (const amp of amps) {
        body += text.slice(at, amp - start) + parent;
        at = amp - start + 1;
      }
      body = (body + text.slice(at)).trim();
      const prefix = opensOnCombinator(text) || (descendant && amps.length === 0);
      return prefix ? `${parent} ${body}` : body;
    })
    .join(', ');
}

/** What a context's own declarations apply to. */
const selectorOf = (c: Context): string => (c.kind === 'scope' ? SCOPING_ROOT : c.selector);

/** A selector made whole inside `within`: nested in a style rule, `&` is `:is(parent)`; in a scope, the scoping root; at the
 *  top level, the document's root. */
function absolute(selector: string, within: Context | null): string {
  if (!within) return nestedSelector(selector, TOP_LEVEL_ROOT, false);
  if (within.kind === 'scope') return nestedSelector(selector, SCOPING_ROOT, false);
  return nestedSelector(selector, `:is(${within.selector})`, true);
}

function scopesOf(c: Context | null): Scope[] {
  if (!c) return [];
  return c.kind === 'scope' ? [...scopesOf(c.within), c.scope] : scopesOf(c.within);
}

/** The parent selector `&` names in an `@scope` prelude nested in `within`. */
const preludeParent = (within: Context | null) => (!within ? TOP_LEVEL_ROOT : within.kind === 'scope' ? SCOPING_ROOT : `:is(${within.selector})`);

const isPropertyRule = (rule: CSSRule): rule is CSSPropertyRule => typeof CSSPropertyRule !== 'undefined' && rule instanceof CSSPropertyRule;
const isScope = (rule: CSSRule): rule is CSSScopeRule => 'start' in rule && 'end' in rule;
const isLayerBlock = (rule: CSSRule): rule is CSSLayerBlockRule => typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule;
const isLayerStatement = (rule: CSSRule): rule is CSSLayerStatementRule =>
  typeof CSSLayerStatementRule !== 'undefined' && rule instanceof CSSLayerStatementRule;

/** Whether `style`'s text has lost a value: a longhand set by a `var()` shorthand that a later longhand partly overrides
 *  has no text of its own, and is written empty. */
const lostText = (style: CSSStyleDeclaration): boolean =>
  /:\s*(?:!important\s*)?(?:;|$)/.test(style.cssText)
  && Array.from(style).some((p) => !p.startsWith('--') && style.getPropertyValue(p) === '');

function rulesOf(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules;
  } catch {
    // A cross-origin sheet refuses to be read.
    return null;
  }
}

/** Collects the blocks of `sheets` that apply where `doc` is shown: a disabled sheet, or one whose media, a media rule's or a
 *  supports rule's condition is unmet, adds nothing; one this environment cannot test counts. */
export function blocksOf(sheets: Iterable<CSSStyleSheet>, doc: Document): Blocks {
  const view = doc.defaultView;
  const mediaMet = (media: MediaList | null | undefined): boolean => !media?.mediaText || (view?.matchMedia?.(media.mediaText).matches ?? true);
  const layers = new CascadeLayers();
  const blocks: Block[] = [];
  const registered = new Map<string, Registration>();

  /** A sheet's own media and `disabled` decide it, for top-level, adopted and imported sheets alike. */
  const sheetApplies = (sheet: CSSStyleSheet) => !sheet.disabled && mediaMet(sheet.media);

  const writtenBy = new Map<CSSStyleSheet, (rule: CSSRule) => string | null>();
  const textOf = (rule: CSSRule, style: CSSStyleDeclaration): string => {
    const sheet = rule.parentStyleSheet;
    if (!sheet || !lostText(style)) return style.cssText;
    let written = writtenBy.get(sheet);
    if (!written) writtenBy.set(sheet, (written = writtenIn(sheet)));
    return written(rule) ?? style.cssText;
  };

  const visit = (rules: CSSRuleList, host: Element, layer: string, tentative: boolean, within: Context | null): void => {
    for (const rule of Array.from(rules)) {
      if (rule.type === KEYFRAMES_RULE) continue;
      if (typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule) {
        const sheet = rule.styleSheet;
        if (!sheet || !mediaMet(rule.media) || !sheetApplies(sheet)) continue;
        // An engine without cascade layers gives no layerName: the sheet's rules join the importing layer.
        const named = (rule as { layerName?: string | null }).layerName ?? null;
        const inner = named === null ? layer : named === '' ? layers.declareAnonymous(layer) : layers.declare(layer, named);
        const imported = rulesOf(sheet);
        if (imported) visit(imported, host, inner, tentative, null);
        continue;
      }
      if (isPropertyRule(rule)) {
        // A registration inside a condition this cannot test is not known to apply.
        if (!tentative && within === null) {
          const initial = rule.initialValue;
          registered.set(rule.name, { syntax: rule.syntax, inherits: rule.inherits, initialValue: initial === null || initial === '' ? null : initial });
        }
        continue;
      }
      if (isLayerStatement(rule)) {
        for (const name of Array.from(rule.nameList)) layers.declare(layer, name);
        continue;
      }
      if (rule.type === STYLE_RULE) {
        const style = rule as CSSStyleRule;
        const selector = absolute(style.selectorText, within);
        blocks.push({ target: { selector, scopes: scopesOf(within) }, cssText: textOf(style, style.style), layer, tentative });
        if (style.cssRules) visit(style.cssRules, host, layer, tentative, { kind: 'style', selector, within });
        continue;
      }
      if (rule.type === NEWER_RULE && within !== null && !('cssRules' in rule)) {
        // Declarations written after a nested rule, or directly in an `@scope` (`CSSNestedDeclarations`), are the enclosing
        // rule's, or the scoping root's.
        const { style } = rule as CSSRule & { style?: CSSStyleDeclaration };
        if (style) blocks.push({ target: { selector: selectorOf(within), scopes: scopesOf(within) }, cssText: textOf(rule, style), layer, tentative });
        continue;
      }
      const children = (rule as Partial<CSSGroupingRule>).cssRules;
      if (!children) continue;
      if (typeof CSSMediaRule !== 'undefined' && rule instanceof CSSMediaRule && !mediaMet(rule.media)) continue;
      if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule && !(view?.CSS?.supports?.(rule.conditionText) ?? true)) continue;
      // `@starting-style` holds only a transition's first frame, never the steady state.
      if (typeof CSSStartingStyleRule !== 'undefined' && rule instanceof CSSStartingStyleRule) continue;
      if (isLayerBlock(rule)) {
        visit(children, host, rule.name === '' ? layers.declareAnonymous(layer) : layers.declare(layer, rule.name), tentative, within);
      } else if (isScope(rule)) {
        const parent = preludeParent(within);
        const scope: Scope = {
          start: rule.start && nestedSelector(rule.start, parent, false),
          end: rule.end && nestedSelector(rule.end, SCOPING_ROOT, false),
          host,
        };
        visit(children, host, layer, tentative, { kind: 'scope', scope, within });
      } else {
        const container = typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule;
        visit(children, host, layer, tentative || container, within);
      }
    }
  };

  for (const sheet of sheets) {
    if (!sheetApplies(sheet)) continue;
    const rules = rulesOf(sheet);
    if (rules) visit(rules, sheet.ownerNode?.parentElement ?? doc.documentElement, '', false, null);
  }
  return { blocks, layerRanks: layers.ranks(), registered };
}
