/** Reading the runs of a `<text>`: its text and its `<tspan>` children. */

import { resolveScreenLength, type Stroke } from '@weasel-js/core';
import { DEFAULT_TEXT_STYLE, resolveRunFace, resolveTextStyle, scriptMetricsFor, type StyledRun, type TextStyle } from '@weasel-js/text';
import { joinLines, type LineTracker, statesLines, writtenByWeasel } from '../text/tspanLines';
import { appendAll } from '../text/appendAll';
import { breaksOf, HYPHEN_ATTR, SOFT_HYPHEN } from '../text/hardBreaks';
import { TextTurns, turnRuns, turnsOf } from './glyphTurns';
import { placeTspanRun, readList, TextShifts } from './glyphShifts';
import { raiseRuns } from './glyphRises';
import { type Piece, planLines } from './linePlan';
import { flatParts } from './flatText';
import { glyphCount, isCharacterData, type KeptText, preservedRun, preservesSpace, trimLineEnd } from './textWhitespace';
import { strokeScale } from '../properties/lengths';
import { lineHeightOf } from '../properties/propertyLengths';
import { fontSizeOf } from '../properties/fontSize';
import { inheritedLang, ownLang } from './textLang';
import type { GradientTable } from '../paint/readGradients';
import { declaredOf, deriveStyle, ownProp, ownValue, styleValue, visibilityHides, type StyleContext } from '../cascade/cascade';
import { noteDropped, notePaintOrder } from '../cascade/dropped';
import { ownOf } from '../cascade/own';
import { readProperty, shiftInEms, type InheritedPropertyName, type PropertyValue, type ReadPropertyName } from '../properties/properties';
import { readPaint, readStroke, isNonScalingStroke, setsOwnFill, setsOwnStroke, coreStroke, corePaint, coreTextFill } from '../paint/readPaint';
import { hasPrivateMarkers, withOutlinedStroke } from '../stroke/strokeOutlineSvg';
import { fadeRun } from '../paint/fadePaint';
import { paintOpacitiesFromOf } from '../smil/smilShapes';
import { takeRunsFrom, withRunFrom } from './runOpacityFrom';
import type { SvgAnimatedFrom } from '../types';
import { shownText, tspanStretches } from './nestedTspans';
import { leftOutOfText } from '../read/hiddenElement';
import { tagOf } from '../read/svgTag';
import { nested } from '../read/nestingLimit';

/**
 * The element's runs, with a `\n` wherever a `<tspan>` opens a new line:
 * text nodes become plain runs, and `<tspan>` elements become runs carrying
 * their attribute overrides. Glyphs moved off their line are raised or
 * lowered by `baselineShift`, and turned glyphs take `rotate`. `lead` is how far a leading `dx` moves the text;
 * `firstX`, where the first glyph's tspan places it with an `x` of its own, is where the text starts in place of its own `x`.
 */
export function readRuns(
  el: Element,
  tracker: LineTracker,
  inheritedShift: Pick<StyledRun, 'script' | 'baselineShift'>,
  textStyle: TextStyle,
  gradients: GradientTable,
  leafStyle: StyleContext,
  kept: KeptText,
  onWarn: (m: string) => void,
): { runs: StyledRun[]; lead: number; firstX?: number; runsFrom?: (SvgAnimatedFrom | null)[] } {
  const runLines: StyledRun[][] = [[]];
  const fontSize = resolveScreenLength(textStyle.fontSize ?? 16, 1);
  // The size the text's own lengths are of: `fontSize`, or the zero it stands in for.
  const lengthSize = fontSizeOf(leafStyle);
  const turns = new TextTurns(el, onWarn);
  let leading = 0;
  /** The break characters of the lines opened, in order. */
  const seps: string[] = [];
  let lead = 0;
  let firstX: number | undefined;
  // Every run is read, and every line opened, before any is placed: the text's
  // `x` list is folded into spacing by measuring together the runs it reaches.
  const styled = new ChainStyle(el, gradients, leafStyle, textStyle, fontSize, onWarn);
  const pieces = planLines(el, piecesOf(el, styled, inheritedShift, kept, onWarn), tracker, onWarn, lengthSize);
  const shifts = new TextShifts(el, onWarn, pieces, textStyle, lengthSize);
  let afterText = false;
  for (const { tspan: sp, run, lines, rises } of pieces) {
    if (run.text === '' && !(sp && statesLines(sp))) {
      runLines[runLines.length - 1].push(run);
      continue;
    }
    appendAll(seps, sp ? breaksOf(sp, lines) : Array<string>(lines).fill('\n'));
    if (!afterText) leading += lines;
    else for (let n = 0; n < lines; n++) runLines.push([]);
    if (run.text === '') {
      runLines[runLines.length - 1].push(preservedRun(run));
      continue;
    }
    if (sp) {
      const inheritedDx = shifts.take(run);
      if (!afterText && !inheritedDx.merged) firstX ??= readList(sp, 'x', () => {})[0];
      lead += placeTspanRun(sp, run, runLines, textStyle, onWarn, inheritedDx);
    } else {
      lead += shifts.place(run, runLines, textStyle);
    }
    raiseRuns(runLines[runLines.length - 1], rises, fontSize, textStyle);
    turnRuns(runLines[runLines.length - 1], turns.take(glyphCount(run.text), sp ? turnsOf(sp, onWarn) : undefined));
    afterText = true;
  }
  for (const line of runLines) trimLineEnd(line);
  // A zero-size text is read at a size of its own, so the runs taking that zero are scaled to nothing.
  if (lengthSize === 0) {
    for (const line of runLines) for (const r of line) if (r.fontSize == null && r.fontScale == null) r.fontScale = 0;
  }
  const runs = joinLines(runLines, leading, seps);
  const runsFrom = takeRunsFrom(runs);
  return { runs, lead, ...(firstX !== undefined ? { firstX } : {}), ...(runsFrom ? { runsFrom } : {}) };
}

/** `run`, marked to keep its white space where `xml:space` on `from` or around it says to. */
const spaced = (from: Element, run: StyledRun): StyledRun => (preservesSpace(from) ? preservedRun(run) : run);

/** `run` taking its place on the line and painting nothing, as a hidden glyph does. */
function unpainted(run: StyledRun): StyledRun {
  return { ...run, fill: null, stroke: {} };
}

/** The runs of `el`'s children, in order, each with the view of the tspan that places it. */
function piecesOf(
  el: Element, styled: ChainStyle, inheritedShift: Pick<StyledRun, 'script' | 'baselineShift'>, kept: KeptText, onWarn: (m: string) => void,
): Piece[] {
  // An `em` in a tspan's own lists is of its size in the text's cascade, which a `<use>` may have set.
  const sizeOf = (e: Element): number => {
    const chain: Element[] = [];
    for (let n: Element | null = e; n && n !== el; n = n.parentElement) chain.unshift(n);
    return fontSizeOf(styled.style(chain));
  };
  const partsOf = (flat: Element, chain: readonly Element[]) => flatParts(flat, styled.style(chain), kept);
  const piece = (tspan: Element | null, from: Element, run: StyledRun, hidden: boolean): Piece =>
    ({ tspan, run: spaced(from, hidden ? unpainted(run) : run) });
  return nested(onWarn, () => Array.from(el.childNodes).flatMap((child): Piece[] => {
    if (isCharacterData(child)) {
      const text = shownText(child, onWarn, kept);
      return text ? [piece(null, el, { text, ...inheritedShift }, visibilityHides(styled.style([])))] : [];
    }
    if (child.nodeType !== 1 || leftOutOfText(child as Element)) return [];
    const inner = child as Element;
    if (tagOf(inner) !== 'tspan') {
      onWarn(`<text> child <${inner.tagName}> not supported; flattening text content`);
      return flatParts(inner, styled.style([]), kept, onWarn)
        .map(({ text, hidden }) => piece(null, inner, { ...styled.run([], text, inner), ...inheritedShift }, hidden));
    }
    return tspanStretches(inner, kept, onWarn, sizeOf, partsOf).map(({ at, chain, text: shown, flat, hidden }) => {
      // A line written as the layout broke it ends in the hyphen it draws, which the text holds as a soft hyphen.
      const text = chain.at(-1)!.hasAttribute(HYPHEN_ATTR) ? SOFT_HYPHEN : shown;
      const run = styled.run(chain, text, flat);
      return piece(at, flat ?? at, styled.shifts(chain) ? run : { ...run, ...inheritedShift }, hidden ?? visibilityHides(styled.style(chain)));
    });
  })) ?? [];
}

/** The run style a chain of nested tspans gives its text, outermost first, each element read once. */
class ChainStyle {
  private readonly runs = new Map<Element, StyledRun>();
  private readonly styles = new Map<Element, StyleContext>();
  /** The size a run's scale and shift are ems of: the text's, or the node's where the text's is zero. */
  private readonly rootSize: number;

  constructor(
    private readonly text: Element,
    private readonly gradients: GradientTable,
    private readonly leafStyle: StyleContext,
    private readonly textStyle: TextStyle,
    nodeSize: number,
    private readonly onWarn: (m: string) => void,
  ) {
    const own = fontSizeOf(leafStyle);
    this.rootSize = own > 0 ? own : nodeSize;
  }

  /** The cascade on the innermost of `chain`. */
  style(chain: readonly Element[]): StyleContext {
    let style = this.leafStyle;
    for (const e of chain) {
      let own = this.styles.get(e);
      if (own === undefined) {
        own = deriveStyle(style, e);
        this.styles.set(e, own);
      }
      style = own;
    }
    return style;
  }

  /** Whether a tspan of `chain` states a baseline shift, zero included, that was read. */
  shifts(chain: readonly Element[]): boolean {
    return chain.some((e) => shiftsRun(this.own(chain, e)));
  }

  /** The font size around `chain[i]`, in user units. */
  private sizeAround(chain: readonly Element[], i: number): number {
    return fontSizeOf(this.style(chain.slice(0, i)));
  }

  /** `text`'s run under `chain`: each tspan's own overrides over the ones around it, painted at their opacity.
   *  Shifts nest: each tspan's is measured from the baseline the ones around it moved, so two or more add up. `flat` is the element under them the text is taken from,
   *  where that is none of them. */
  run(chain: readonly Element[], text: string, flat?: Element): StyledRun {
    const out = this.merged(chain, text);
    const shifting = chain.filter((e) => shiftsRun(this.own(chain, e)));
    // A lone script on text of another size climbs by that size, where the run's preset is of the root's.
    const resized = out.script != null && shifting.some((e) => this.sizeAround(chain, chain.indexOf(e)) !== this.rootSize);
    if (shifting.length > 1 || resized) out.baselineShift = shifting.reduce((sum, e) => sum + this.rise(chain, chain.indexOf(e)), 0);
    // A shift of zero only stood for a reset of an outer tspan's.
    if (out.baselineShift === 0 && out.script == null) delete out.baselineShift;
    const opacity = chain.reduce((o, e) => o * (ownOf(e, 'tspan', 'opacity') ?? 1), 1);
    const stroked = this.pinned(out, chain, flat);
    const run = opacity < 1 ? fadeRun(this.painted(stroked, chain), opacity) : stroked;
    // A paint the run holds takes its opacity from the element holding its letters, and an animated one from there up.
    const holder = flat ?? chain.at(-1) ?? this.text;
    return withRunFrom(run, paintOpacitiesFromOf(holder, { fill: !!run.fill, stroke: !!run.stroke?.paint }, opacity));
  }

  /** `run` with its stroke's width in pixels where `vector-effect` on the element holding the letters says to, and in user
   *  units anywhere else: the property does not inherit, so neither the text's nor an outer tspan's reaches them. */
  private pinned(run: StyledRun, chain: readonly Element[], flat: Element | undefined): StyledRun {
    const holder = flat ?? chain.at(-1);
    const nonScaling = holder !== undefined && isNonScalingStroke(holder, 'tspan');
    if (run.stroke === undefined) {
      const stroke = nonScaling === isNonScalingStroke(this.text, 'text') ? undefined : this.textStroke(chain, nonScaling);
      return stroke ? { ...run, stroke } : run;
    }
    const width = run.stroke?.width;
    if (width === undefined) return run;
    const n = typeof width === 'object' ? width.px : width;
    return { ...run, stroke: { ...run.stroke, width: nonScaling ? { px: n } : n } };
  }

  /** The text's stroke as `chain`, which sets none, inherits it. */
  private textStroke(chain: readonly Element[], nonScaling: boolean): Stroke | undefined {
    const stroke = readStroke(this.style(chain), this.gradients, this.onWarn, nonScaling, hasPrivateMarkers(this.text), false, this.text);
    return coreStroke(withOutlinedStroke(this.text, stroke));
  }

  /** The overrides `chain` lays on its text, innermost last, with no shift summed. */
  private merged(chain: readonly Element[], text: string): StyledRun {
    const out: StyledRun = { text };
    for (const e of chain) overlay(out, this.own(chain, e));
    return out;
  }

  /** `e`'s own overrides, read in the cascade of the part of `chain` around it. */
  private own(chain: readonly Element[], e: Element): StyledRun {
    let own = this.runs.get(e);
    if (own === undefined) {
      own = readTspanRun(e, this.gradients, this.style(chain.slice(0, chain.indexOf(e))), this.rootSize, this.onWarn, writtenByWeasel(this.text));
      this.runs.set(e, own);
    }
    return own;
  }

  /** How far `chain[i]`'s own shift raises its text, in ems of the root size; a script by its face's preset,
   *  of the size around it. */
  private rise(chain: readonly Element[], i: number): number {
    const own = this.own(chain, chain[i]);
    if (own.script == null) return own.baselineShift ?? 0;
    const face = resolveRunFace(this.merged(chain.slice(0, i + 1), ''), resolveTextStyle(this.textStyle));
    const { shift } = scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[own.script];
    return (shift * this.sizeAround(chain, i)) / this.rootSize;
  }

  /** `run` with the fill and stroke it inherits from the node spelled out. */
  private painted(run: StyledRun, chain: readonly Element[]): StyledRun {
    const style = this.style(chain);
    const out = { ...run };
    if (out.fill === undefined) out.fill = coreTextFill(style, this.gradients, this.onWarn);
    if (out.stroke === undefined) {
      // `pinned` has settled one whose width the text states otherwise.
      const stroke = this.textStroke(chain, isNonScalingStroke(this.text, 'text'));
      if (stroke) out.stroke = stroke;
    }
    return out;
  }
}

/** Whether `own`, one tspan's overrides, holds a baseline shift. */
const shiftsRun = (own: StyledRun): boolean => own.script != null || own.baselineShift != null;

/** Fields one property sets together: a run that sets any of a group replaces the whole group. */
const TOGETHER: readonly (readonly (keyof StyledRun)[])[] = [['bold', 'fontWeight'], ['fontSize', 'fontScale'], ['script', 'baselineShift']];

function overlay(run: StyledRun, over: StyledRun): void {
  for (const group of TOGETHER) {
    if (group.some((k) => over[k] !== undefined)) for (const k of group) delete run[k];
  }
  Object.assign(run, Object.fromEntries(Object.entries(over).filter(([k, v]) => k !== 'text' && v !== undefined)));
}

/** The initial value of each property a run reads, as the keyword its reader takes. */
const INITIAL_WORDS = {
  'font-weight': 'normal', 'font-style': 'normal', 'font-size': 'medium', 'font-family': DEFAULT_TEXT_STYLE.fontFamily,
  'letter-spacing': 'normal', 'text-transform': 'none', 'font-variant': 'normal',
} as const satisfies Partial<Record<InheritedPropertyName & ReadPropertyName, string>>;

/** `el`'s own value of `prop`, with `initial` read as the value it stands for, as `deriveStyle` resets it. */
function ownRead<K extends keyof typeof INITIAL_WORDS>(el: Element, prop: K, onWarn: (m: string) => void, fontSize?: number): PropertyValue<K> | undefined {
  const own = ownProp(el, prop);
  const initial = own?.trim().toLowerCase() === 'initial' ? INITIAL_WORDS[prop] : undefined;
  return readProperty(prop, initial ?? own, onWarn, fontSize, prop === 'font-size' ? (unit) => strokeScale(el, unit) : undefined);
}

function readTspanRun(
  el: Element,
  gradients: GradientTable,
  style: StyleContext,
  rootSize: number,
  onWarn: (m: string) => void,
  fromWeasel: boolean,
): StyledRun {
  const run: StyledRun = { text: '' };
  const tspanStyle = deriveStyle(style, el);
  noteDropped(el, 'tspan', tspanStyle);
  const own = ownRead(el, 'font-weight', onWarn);
  // `bolder` and `lighter` are read as the weight they compute to over the text's.
  const fw = own === 'bolder' || own === 'lighter' ? styleValue(tspanStyle, 'font-weight') : own;
  // 700 is the bold flag's own spelling; any other weight is the run's.
  if (fw === 'bold' || fw === 700) run.bold = true;
  else if (fw === 'normal') run.fontWeight = 400;
  else if (typeof fw === 'number') run.fontWeight = fw;
  const fs = ownRead(el, 'font-style', onWarn);
  if (fs) run.italic = fs === 'italic';
  const ff = ownRead(el, 'font-family', onWarn);
  if (ff) run.fontFamily = ff;
  const size = ownRead(el, 'font-size', onWarn);
  if (size?.fontSize != null) run.fontSize = size.fontSize;
  // A run's scale and shift are of the text's size, which an outer tspan may have changed.
  const parentSize = fontSizeOf(style);
  const ofRoot = (ems: number): number => (parentSize === rootSize ? ems : (ems * parentSize) / rootSize);
  if (size?.fontScale != null) run.fontScale = ofRoot(size.fontScale);
  const ls = ownRead(el, 'letter-spacing', onWarn, fontSizeOf(tspanStyle));
  // `normal` (read as null) resets tracking the text or an outer tspan set.
  if (ls != null) run.letterSpacing = ls;
  else if (ls === null && styleValue(style, 'letter-spacing')) run.letterSpacing = 0;
  // The property does not inherit, so `unset` is `initial`.
  const initialShift = /^(?:initial|unset)$/i.test(declaredOf(el, 'baseline-shift')?.trim() ?? '');
  const shift = initialShift ? {} as PropertyValue<'baseline-shift'> : ownOf(el, 'tspan', 'baseline-shift', onWarn, fontSizeOf(tspanStyle));
  if (shift) {
    const rise = shiftInEms(shift, rootSize, parentSize, fromWeasel ? undefined : lineHeightOf(tspanStyle));
    if (rise.script !== undefined) run.script = rise.script;
    else run.baselineShift = rise.baselineShift ?? 0;
  }
  const decoration = ownValue(el, 'text-decoration-line', onWarn);
  if (decoration?.underline) run.underline = true;
  if (decoration?.strikethrough) run.strikethrough = true;
  if (decoration?.overline) run.overline = true;
  const transform = ownRead(el, 'text-transform', onWarn);
  if (transform) run.textTransform = transform;
  const variant = ownRead(el, 'font-variant', onWarn);
  if (variant) run.fontVariantCaps = variant;
  const lang = ownLang(el)?.trim();
  // An empty one is kept only where it clears a language around it.
  if (lang || (lang === '' && el.parentElement && inheritedLang(el.parentElement))) run.lang = lang;
  const takesFill = setsOwnFill(el, tspanStyle);
  const takesStroke = setsOwnStroke(el, tspanStyle);
  const checksOrder = tspanStyle['paint-order'] !== undefined;
  const quiet = (): void => {};
  const fill = takesFill || checksOrder ? readPaint(tspanStyle, 'fill', gradients, takesFill ? onWarn : quiet) : undefined;
  const stroke = takesStroke || checksOrder
    ? withOutlinedStroke(el, readStroke(tspanStyle, gradients, takesStroke ? onWarn : quiet, isNonScalingStroke(el, 'tspan'), hasPrivateMarkers(el), false, el))
    : undefined;
  if (takesFill && fill !== undefined) {
    const paint = corePaint(fill);
    run.fill = paint === null ? null : { paint };
  }
  if (takesStroke) run.stroke = coreStroke(stroke) ?? {};
  if (checksOrder) notePaintOrder(el, tspanStyle, fill, stroke);
  return run;
}
