/** Reading the runs of a `<text>`: its text and its `<tspan>` children. */

import { resolveScreenLength, type Stroke } from '@weasel-js/core';
import { resolveRunFace, resolveTextStyle, scriptMetricsFor, type StyledRun, type TextStyle } from '@weasel-js/text';
import { joinLines, LineTracker, statesLines } from '../text/tspanLines';
import { breaksOf, HYPHEN_ATTR, SOFT_HYPHEN } from '../text/hardBreaks';
import { TextTurns, turnRuns, turnsOf } from './glyphTurns';
import { type Piece, placeTspanRun, readList, TextShifts } from './glyphShifts';
import { type Moves, movesOf, NO_MOVES, raiseRuns, risesOver, TextMoves } from './glyphRises';
import { collapseRunWhitespace, droppedEmptied, holdsGlyphs, preservedRun, preservesSpace } from './textWhitespace';
import { fontSizeOf } from '../properties/fontSize';
import { ownLang } from './textLang';
import type { GradientTable } from '../paint/readGradients';
import { declaredOf, deriveStyle, ownProp, ownValue, styleValue, visibilityHides, type StyleContext } from '../cascade/cascade';
import { noteDropped } from '../cascade/dropped';
import { ownOf } from '../cascade/own';
import { readProperty, type InheritedPropertyName, type PropertyValue, type ReadPropertyName } from '../properties/properties';
import { getOwn } from '@weasel-js/registry';
import { readStroke, isNonScalingStroke, setsOwnFill, setsOwnStroke, coreStroke, coreTextFill } from '../paint/readPaint';
import { hasPrivateMarkers, withOutlinedStroke } from '../stroke/strokeOutlineSvg';
import { fadeRun } from '../paint/fadePaint';
import { paintOpacitiesFromOf } from '../smil/smilShapes';
import { takeRunsFrom, withRunFrom } from './runOpacityFrom';
import type { SvgAnimatedFrom } from '../types';
import { holdsOnlyText, isCharacterData, shownText, textIn, tspanStretches } from './nestedTspans';
import { drawsRun, leftOutOfText } from '../read/hiddenElement';
import { tagOf } from '../read/svgTag';
import { nested } from '../read/nestingLimit';

/** Whether text read under `style` paints nothing: hidden there, unless `flat`, an element read as text, draws a run. */
const hiddenFlat = (style: StyleContext, flat: Element | undefined): boolean =>
  visibilityHides(style) && !(flat && drawsRun(flat, style));

const glyphCount = (text: string): number => Array.from(text).length;

/** Whether `el` declares a baseline shift of its own: `inherit` takes the one around it. */
const declaresShift = (el: Element): boolean => {
  const own = declaredOf(el, 'baseline-shift');
  return own != null && own.trim().toLowerCase() !== 'inherit';
};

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
  onWarn: (m: string) => void,
): { runs: StyledRun[]; lead: number; firstX?: number; runsFrom?: (SvgAnimatedFrom | null)[] } {
  const runLines: StyledRun[][] = [[]];
  const fontSize = resolveScreenLength(textStyle.fontSize ?? 16, 1);
  const moves = new TextMoves(el, onWarn, fontSize);
  const turns = new TextTurns(el, onWarn);
  const turn = (text: string, own?: readonly number[]): void =>
    turnRuns(runLines[runLines.length - 1], turns.take(glyphCount(text), own));
  const raise = (text: string, own: Moves, inherited: Moves, placed: boolean): void =>
    raiseRuns(runLines[runLines.length - 1], risesOver(Array.from(text), own, inherited, tracker, placed), fontSize, textStyle);
  let leading = 0;
  /** The break characters of the lines opened, in order. */
  const seps: string[] = [];
  let lead = 0;
  let firstX: number | undefined;
  if (holdsOnlyText(el) && (el.hasAttribute('dx') || el.hasAttribute('x'))) {
    const t = textIn(el, onWarn);
    if (t) {
      lead = placeTspanRun(el, spaced(el, { text: t, ...inheritedShift }), runLines, textStyle, onWarn, undefined, fontSize);
      raise(t, NO_MOVES, moves.take(glyphCount(t)), false);
      turn(t);
    }
  } else {
    // Every run is read before any is placed: the text's `x` list is folded
    // into spacing by measuring together the runs it reaches.
    const styled = new ChainStyle(el, gradients, leafStyle, textStyle, fontSize, onWarn);
    // An `em` in a tspan's own lists is of its size in the text's cascade, which a `<use>` may have set.
    const sizeOf = (e: Element): number => {
      const chain: Element[] = [];
      for (let n: Element | null = e; n && n !== el; n = n.parentElement) chain.unshift(n);
      return fontSizeOf(styled.style(chain));
    };
    const read = (nested(onWarn, () => Array.from(el.childNodes).flatMap((child): (Piece & { hidden: boolean })[] => {
      if (child.nodeType === 1 && leftOutOfText(child as Element)) return [];
      if (child.nodeType === 1 && tagOf((child as Element)) === 'tspan') {
        return tspanStretches(child as Element, onWarn, sizeOf).map(({ at, chain, text: shown, flat }) => {
          // A line written as the layout broke it ends in the hyphen it draws, which the text holds as a soft hyphen.
          const text = chain.at(-1)!.hasAttribute(HYPHEN_ATTR) ? SOFT_HYPHEN : shown;
          const run = styled.run(chain, text, flat);
          const shifted = chain.some(declaresShift);
          return { tspan: at, run: spaced(flat ?? at, shifted ? run : { ...run, ...inheritedShift }), hidden: hiddenFlat(styled.style(chain), flat) };
        });
      }
      if (child.nodeType === 1) onWarn(`<text> child <${(child as Element).tagName}> not supported; flattening text content`);
      else if (!isCharacterData(child)) return [];
      const t = shownText(child, onWarn);
      const flat = child.nodeType === 1 ? (child as Element) : undefined;
      return t ? [{ tspan: null, run: spaced(flat ?? el, { ...(flat ? styled.run([], t, flat) : { text: t }), ...inheritedShift }), hidden: hiddenFlat(leafStyle, flat) }] : [];
    })) ?? []).map(({ tspan, run, hidden }) => ({ tspan, run: hidden ? unpainted(run) : run }));
    const shown = droppedEmptied(read.map((p) => p.run));
    const pieces = read.map(({ tspan }, i) => ({ tspan, run: shown[i]! }));
    const shifts = new TextShifts(el, onWarn, pieces, textStyle, lineOpenings(el, pieces, fontSize));
    for (const { tspan: sp, run } of pieces) {
      if (run.text === '' && !(sp && statesLines(sp))) {
        runLines[runLines.length - 1].push(run);
        continue;
      }
      if (!sp) {
        lead += shifts.place(run, runLines, textStyle);
        raise(run.text, NO_MOVES, moves.take(glyphCount(run.text)), false);
        turn(run.text);
        continue;
      }
      const x = moves.placesNext;
      const inherited = moves.take(glyphCount(run.text));
      const afterText = runLines.some((line) => line.some((r) => holdsGlyphs(r.text)));
      const lines = tracker.startsLine(sp, afterText, { y: inherited.y[0], dy: inherited.dy[0], x }, run.text !== '');
      // A tspan opening the text steps down from nothing, so it breaks no
      // line unless it says how many it stepped.
      seps.push(...breaksOf(sp, lines));
      if (runLines.length === 1 && runLines[0].every((r) => r.text === '') && statesLines(sp)) leading += lines;
      else for (let n = 0; n < lines; n++) runLines.push([]);
      const inheritedDx = shifts.take(run);
      if (!afterText && runLines.length === 1 && !inheritedDx.merged) firstX ??= readList(sp, 'x', () => {})[0];
      lead += placeTspanRun(sp, run, runLines, textStyle, onWarn, inheritedDx);
      raise(run.text, movesOf(sp, onWarn), inherited, true);
      turn(run.text, turnsOf(sp, onWarn));
    }
  }
  for (const line of runLines) collapseRunWhitespace(line);
  // A zero-size text is read at a size of its own, so the runs taking that zero are scaled to nothing.
  if (fontSizeOf(leafStyle) === 0) {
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

/** For each of `pieces`, whether it opens a line, as `readRuns` walking them
 *  in order will find: its `x` list has to be read before that walk. */
function lineOpenings(el: Element, pieces: readonly Piece[], fontSize: number): boolean[] {
  const quiet = (): void => {};
  const tracker = new LineTracker(el, quiet, fontSize);
  const moves = new TextMoves(el, quiet, fontSize);
  let afterText = false;
  return pieces.map(({ tspan, run }) => {
    const glyphs = Array.from(run.text);
    const x = moves.placesNext;
    const inherited = moves.take(glyphs.length);
    const from = tracker.baseline;
    if (tspan) tracker.startsLine(tspan, afterText, { y: inherited.y[0], dy: inherited.dy[0], x }, glyphs.length > 0);
    const opens = tracker.baseline !== from;
    risesOver(glyphs, tspan ? movesOf(tspan, quiet) : NO_MOVES, inherited, tracker, tspan !== null);
    if (holdsGlyphs(run.text)) afterText = true;
    return opens;
  });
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

  /** `text`'s run under `chain`: each tspan's own overrides over the ones around it, painted at their opacity.
   *  Shifts nest: each tspan's is measured from the baseline the ones around it moved, so two or more add up. `flat` is the element under them the text is taken from,
   *  where that is none of them. */
  run(chain: readonly Element[], text: string, flat?: Element): StyledRun {
    const out = this.merged(chain, text);
    const shifting = chain.filter((e) => this.own(chain, e).script != null || this.own(chain, e).baselineShift != null);
    if (shifting.length > 1) out.baselineShift = shifting.reduce((sum, e) => sum + this.rise(chain, chain.indexOf(e)), 0);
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
    const stroke = readStroke(this.style(chain), this.gradients, this.onWarn, nonScaling, hasPrivateMarkers(this.text));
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
      own = readTspanRun(e, this.gradients, this.style(chain.slice(0, chain.indexOf(e))), this.rootSize, this.onWarn);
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
    return (shift * fontSizeOf(this.style(chain.slice(0, i)))) / this.rootSize;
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

/** Fields one property sets together: a run that sets any of a group replaces the whole group. */
const TOGETHER: readonly (readonly (keyof StyledRun)[])[] = [['bold', 'fontWeight'], ['fontSize', 'fontScale'], ['script', 'baselineShift']];

function overlay(run: StyledRun, over: StyledRun): void {
  for (const group of TOGETHER) {
    if (group.some((k) => over[k] !== undefined)) for (const k of group) delete run[k];
  }
  Object.assign(run, Object.fromEntries(Object.entries(over).filter(([k, v]) => k !== 'text' && v !== undefined)));
}

/** The initial value of each property a run reads, as the keyword its reader takes. */
const INITIAL_WORDS: Readonly<Record<string, string>> = {
  'font-weight': 'normal', 'font-style': 'normal', 'font-size': 'medium', 'letter-spacing': 'normal',
  'text-transform': 'none', 'font-variant': 'normal',
};

/** `el`'s own value of `prop`, with `initial` read as the value it stands for, as `deriveStyle` resets it. */
function ownRead<K extends InheritedPropertyName & ReadPropertyName>(el: Element, prop: K, onWarn: (m: string) => void, fontSize?: number): PropertyValue<K> | undefined {
  const own = ownProp(el, prop);
  const initial = own?.trim().toLowerCase() === 'initial' ? getOwn(INITIAL_WORDS, prop) : undefined;
  return readProperty(prop, initial ?? own, onWarn, fontSize);
}

function readTspanRun(
  el: Element,
  gradients: GradientTable,
  style: StyleContext,
  rootSize: number,
  onWarn: (m: string) => void,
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
  const initialShift = /^initial$/i.test(declaredOf(el, 'baseline-shift')?.trim() ?? '');
  const shift = initialShift ? {} as PropertyValue<'baseline-shift'> : ownOf(el, 'tspan', 'baseline-shift', onWarn, fontSizeOf(tspanStyle));
  if (shift?.script != null) run.script = shift.script;
  if (shift?.px != null) run.baselineShift = shift.px / rootSize;
  else if (shift?.baselineShift != null) run.baselineShift = ofRoot(shift.baselineShift);
  // `baseline` or zero replaces a shift an outer tspan set, which `overlay` keeps unless the run sets one.
  else if (shift && shift.script == null) run.baselineShift = 0;
  const decoration = ownValue(el, 'text-decoration-line', onWarn);
  if (decoration?.underline) run.underline = true;
  if (decoration?.strikethrough) run.strikethrough = true;
  if (decoration?.overline) run.overline = true;
  const transform = ownRead(el, 'text-transform', onWarn);
  if (transform) run.textTransform = transform;
  const variant = ownRead(el, 'font-variant', onWarn);
  if (variant) run.fontVariantCaps = variant;
  const lang = ownLang(el)?.trim();
  if (lang) run.lang = lang;
  // Own attributes only, as for the stroke: an inherited fill is the node's already.
  if (setsOwnFill(el, tspanStyle)) {
    run.fill = coreTextFill(tspanStyle, gradients, onWarn);
  }
  // Only where it overrides one — see `setsOwnStroke`. One with no paint draws nothing, so it still replaces the node's.
  if (setsOwnStroke(el, tspanStyle)) {
    run.stroke = coreStroke(withOutlinedStroke(el, readStroke(tspanStyle, gradients, onWarn, isNonScalingStroke(el, 'tspan'), hasPrivateMarkers(el)))) ?? {};
  }
  return run;
}
