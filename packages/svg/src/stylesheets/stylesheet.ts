/** Stylesheet text read into cascade rules: conditional at-rules, layers and source order. */

import { customIdent, parseDeclarations, selectorText, splitTopLevel, stripComments, stripMarkers, type Declaration } from './cssScan';
import { closeOf, closerOf, cssTokens, isDelim, tokenAt } from './cssTokens';
import { specificityFor, type Specificity } from './specificity';
import { DEFAULT_MEDIA_ENVIRONMENT, evaluateMediaQuery, type SvgMediaEnvironment } from './media';
import { evaluateSupports } from './supports';

/** One selector from a style rule; a comma list becomes one rule per selector. */
export interface StyleRule {
  readonly selector: string;
  readonly declarations: readonly Declaration[];
  /** `[ids, classes/attributes/pseudo-classes, types/pseudo-elements]`. */
  readonly specificity: Specificity;
  /** Source position across every `<style>` in the document. */
  readonly order: number;
  /** The cascade layer's full dotted name; `''` is unlayered. A `.` or `\` inside a segment is written
   *  after a `\`, and an anonymous layer's segment starts with U+0000. */
  readonly layer: string;
  /** The prelude of each `@container` block around the rule, outermost first. */
  readonly containers?: readonly string[];
}

/** What a stylesheet's conditional at-rules are evaluated against. */
export interface StylesheetContext {
  /** The environment `@media` answers to; {@link DEFAULT_MEDIA_ENVIRONMENT} when omitted. */
  readonly media?: SvgMediaEnvironment;
  /** Answers `@supports selector(…)`, and which selectors are valid: a style rule whose list it rejects is dropped
   *  whole, and a branch of `:is()` it rejects adds no specificity. Every selector test is false without it, and every
   *  rule's selectors valid. */
  readonly selector?: (selector: string) => boolean;
  /** Receives a notice for each `@import`, which is never fetched. */
  readonly onWarn?: (message: string) => void;
  /** Receives each `@keyframes` block whose conditions hold: its name, unescaped, its body without comments, and
   *  the full name of the layer around it, as {@link StyleRule.layer}. */
  readonly onKeyframes?: (name: string, body: string, layer: string) => void;
}

/**
 * The cascade layers a document declares, in the order CSS Cascade 5 ranks
 * them. Several sheets share one, since a layer's position is fixed by its
 * first declaration anywhere in the document.
 */
export class CascadeLayers {
  private readonly children = new Map<string, string[]>();
  private anonymous = 0;

  /** Declare `name` inside `parent`, dotted or as its segments, keeping any earlier position; returns its full name. */
  declare(parent: string, name: string | readonly string[]): string {
    let full = parent;
    for (const segment of typeof name === 'string' ? name.split('.') : name) {
      const written = segment.replace(/[.\\]/g, '\\$&');
      const child = full ? `${full}.${written}` : written;
      const siblings = this.children.get(full) ?? [];
      if (!siblings.includes(child)) {
        siblings.push(child);
        this.children.set(full, siblings);
      }
      full = child;
    }
    return full;
  }

  /** A fresh layer inside `parent` that nothing can reopen. */
  declareAnonymous(parent: string): string {
    return this.declare(parent, `\u0000${this.anonymous++}`);
  }

  /**
   * Each layer's rank for normal declarations, higher winning: a layer's
   * sublayers rank below its own rules, in declaration order, and unlayered
   * rules (`''`) rank above every layer.
   */
  ranks(): ReadonlyMap<string, number> {
    const out = new Map<string, number>();
    const visit = (name: string): void => {
      for (const child of this.children.get(name) ?? []) visit(child);
      out.set(name, out.size);
    };
    visit('');
    return out;
  }
}

/**
 * Parse stylesheet text into rules. `@media` and `@supports` blocks
 * contribute their rules when their condition holds against `ctx`, nested to
 * any depth, and `@layer` blocks contribute theirs tagged with the layer,
 * which is declared into `layers`. `@container` blocks contribute theirs
 * tagged with the query, which is answered per element. `@import` is reported
 * and not fetched; a `@keyframes` block goes to `ctx.onKeyframes`; every other at-rule (`@font-face`, …) is
 * skipped whole, as are nested blocks inside a rule body. `order` continues
 * from `firstOrder` so several sheets share one source order.
 */
export function parseStylesheet(
  text: string, firstOrder = 0, ctx: StylesheetContext = {}, layers = new CascadeLayers(),
): StyleRule[] {
  const src = stripMarkers(text);
  const rules: StyleRule[] = [];
  parseRuleList({ src, ctx, rules, state: { order: firstOrder, importsAllowed: true, layers } }, 0, src.length, '');
  return rules;
}

/** The names in a `@layer` prelude, each as its segments unescaped: none where it holds only comments, null when any is malformed. */
function layerNames(prelude: string): string[][] | null {
  if (selectorText(prelude) === '') return [];
  const names = splitTopLevel(prelude, ',').map(layerSegments);
  return names.every((n) => n !== null) ? names : null;
}

/** One layer name's identifiers, which nothing but a dot may stand between. */
function layerSegments(name: string): string[] | null {
  const tokens = [...cssTokens(selectorText(name))];
  if (tokens.length % 2 === 0 || tokens.some((t, i) => i % 2 === 1 && !isDelim(t, '.'))) return null;
  const segments = tokens.filter((_, i) => i % 2 === 0).map((t) => customIdent(t));
  return segments.every((s) => s !== null) ? segments : null;
}

/** The name in a `@keyframes` prelude: a string, or an identifier `animation-name` could give unquoted. */
function keyframesName(prelude: string): string | null {
  const [name, ...rest] = [...cssTokens(prelude)].filter((t) => t.kind !== 'space');
  if (rest.length > 0) return null;
  return name?.kind === 'string' ? name.value : customIdent(name, ['none', 'default']);
}

/** A rule's text up to its block or its `;`: an at-rule's name with the rest as written, or `name` null; null when blank. */
function preludeOf(text: string): { name: string | null; rest: string } | null {
  for (const t of cssTokens(text)) {
    if (t.kind === 'space') continue;
    return t.kind === 'at' ? { name: t.value.toLowerCase(), rest: text.slice(t.end) } : { name: null, rest: text };
  }
  return null;
}

interface ListState {
  order: number;
  /** `@import` is valid only at the top of a sheet, ahead of every rule but `@charset` and `@layer`. */
  importsAllowed: boolean;
  readonly layers: CascadeLayers;
  /** The `@container` preludes around the rules being read. */
  containers?: readonly string[];
}

interface Reading { readonly src: string; readonly ctx: StylesheetContext; readonly rules: StyleRule[]; readonly state: ListState }

/** Reads the rules of `src` from `from` to `to`, a sheet or the body of an at-rule in `layer`. */
function parseRuleList(reading: Reading, from: number, to: number, layer: string): void {
  const { src, state } = reading;
  let start = from;
  let i = from;
  while (i < to) {
    const t = tokenAt(src, i)!;
    if (isDelim(t, ';')) {
      readStatement(src.slice(start, i), layer, reading);
      start = t.end;
    } else if (isDelim(t, '{')) {
      const close = closeOf(src, i);
      const end = Math.min(close ?? to, to);
      state.importsAllowed = false;
      // CSS closes a block left open at the end of the sheet, so its body runs to the end.
      readBlock(src.slice(start, i), t.end, close !== null && close <= to ? end - 1 : end, layer, reading);
      start = end;
    }
    i = start > i ? start : closerOf(t) ? closeOf(src, i) ?? to : t.end;
  }
  // CSS ends an at-rule left open at the end of the sheet or of the block around it.
  readStatement(src.slice(start, to), layer, reading);
}

/** An at-rule that ends at a `;`, or at the end of what holds it. */
function readStatement(text: string, layer: string, { ctx, state }: Reading): void {
  const prelude = preludeOf(text);
  if (!prelude) return;
  if (prelude.name === 'import' && state.importsAllowed) {
    ctx.onWarn?.(`@import ${stripComments(prelude.rest).trim()} is not fetched; its rules do not apply`);
  } else if (prelude.name === 'layer') {
    for (const n of layerNames(prelude.rest) ?? []) state.layers.declare(layer, n);
  } else if (prelude.name !== 'charset') {
    state.importsAllowed = false;
  }
}

/** The rule whose block's contents are `src` from `from` to `to`. */
function readBlock(text: string, from: number, to: number, layer: string, reading: Reading): void {
  const { src, ctx, state } = reading;
  const prelude = preludeOf(text);
  if (!prelude) return;
  const { name, rest } = prelude;
  if (name === null) {
    readStyleRule(selectorText(rest), src.slice(from, to), layer, reading);
    return;
  }
  const names = name === 'layer' ? layerNames(rest) : null;
  if (names && names.length <= 1) {
    parseRuleList(reading, from, to, names.length ? state.layers.declare(layer, names[0]) : state.layers.declareAnonymous(layer));
  } else if (name === 'keyframes' || name === '-webkit-keyframes') {
    const keyframes = keyframesName(rest);
    if (keyframes !== null) ctx.onKeyframes?.(keyframes, stripComments(src.slice(from, to)), layer);
  } else if (name === 'container') {
    const outer = state.containers;
    state.containers = [...(outer ?? []), rest];
    parseRuleList(reading, from, to, layer);
    state.containers = outer;
  } else if (conditionHolds(name, rest, ctx)) {
    parseRuleList(reading, from, to, layer);
  }
}

function readStyleRule(selectors: string, body: string, layer: string, { ctx, rules, state }: Reading): void {
  if (ctx.selector && !ctx.selector(selectors)) return;
  const declarations = parseDeclarations(body);
  const isValid = ctx.selector ?? ((): boolean => true);
  const { containers } = state;
  for (const raw of splitTopLevel(selectors, ',')) {
    const selector = raw.trim();
    if (!selector) continue;
    rules.push({
      selector, declarations, specificity: specificityFor(selector, isValid), order: state.order++, layer,
      ...(containers ? { containers } : {}),
    });
  }
}

function conditionHolds(name: string, condition: string, ctx: StylesheetContext): boolean {
  if (name === 'media') return evaluateMediaQuery(condition, ctx.media ?? DEFAULT_MEDIA_ENVIRONMENT);
  if (name === 'supports') return evaluateSupports(condition, { selector: ctx.selector });
  return false;
}
