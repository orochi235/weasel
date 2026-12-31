/**
 * A box no smaller than a text's line boxes, without laying the text out: for
 * an index or a pick that has to know where ten thousand texts might be to
 * rule most of them out.
 *
 * It adds up the advances of the text's own characters, each looked up once a
 * face, and wraps only at spaces before a letter or digit. Real wrapping has every one of those
 * breaks to choose from and more, so it needs no more lines, but for a word
 * wider than the box, which counts here as every line it could fill.
 *
 * A face's positive kerning is added pair by pair, as layout adds it, and what
 * else shaping may add is allowed for with a margin; what it may do to a
 * script that is joined or reordered is not guessed at: such text, like text
 * with small capitals, a character turned emoji by a selector, or a change of
 * case past ASCII, has no cheap bound, and the caller lays it out. An emoji of
 * several characters draws as one, no wider than its parts.
 */
import {
  cachedFontVariant, faceGeneration, glyphMetricsOf, resolveColorCluster, resolveGlyph, type FontStyle, type ResolvedGlyph,
} from '@weasel-js/font';
import type { Rect } from '@weasel-js/geom';
import { resolveScreenLength } from '@weasel-js/paint';
import type { StyledRun } from '../runs';
import { resolveRunFace } from '../runs/resolveRuns';
import { DEFAULT_TEXT_STYLE, type TextStyle } from '../textStyle';
import { registeredShaper } from '../layout/shaping/shaperRegistry';
import { softHyphenGlyph } from '../layout/measure/layoutEntries';
import type { TextPose } from '../pose';

/** What a shaper may add to the sum of a line's advances and their kerning: a share of it, and ems. */
const SHAPED = 1.1, SHAPED_EM = 0.5;
/** What a line holding faces of different ascents may stand taller than its line height, in ems. */
const MIXED_EM = 1.5;
/** The advances of one face's characters, in ems, filled in as they are met. In `latin`, NaN is one not measured yet,
 *  {@link BREAK} a hard break, and {@link REFUSED} what has no cheap bound. */
interface Advances {
  family: string;
  weight: number;
  style: FontStyle;
  latin: Float64Array;
  rest: Map<number, number>;
  /** A character was served by another face, whose ascent may differ. */
  mixed: boolean;
  /** A character was served by a face that may kern it against the next. */
  kerns: boolean;
  /** The positive kerning, in ems, a right character takes after a left one: by left, then right, where both are
   *  below {@link LATIN} (NaN for a pair not read yet), else by `left * 0x110000 + right`. */
  kernRows: (Float64Array | undefined)[];
  kern: Map<number, number>;
  /** The code point a soft hyphen draws as. */
  hyphen: number;
}

const BREAK = -1, REFUSED = -2;
const LATIN = 0x250;
/** From here up a script may be shaped into something its characters' own advances do not bound. */
const SHAPED_SCRIPTS = 0x590;
/** The first character that draws as a color emoji on its own. */
const EMOJI = 0x231a;

/** Faces held before the least recently used is dropped, as `textFit` holds its fits. */
const FACES_LIMIT = 64;
/** Kerning pairs a face holds before it starts over. */
const KERN_LIMIT = 4096;

/** By requested face, least recently used first: a canvas fallback rasterizes the weight asked for, so two requests
 *  that resolve to one face can still measure apart. */
let faces = new Map<string, Advances>();
let facesGeneration = -1;
let last: Advances | null = null;

function advancesOf(family: string, weight: number, style: FontStyle): Advances {
  const generation = faceGeneration();
  if (generation !== facesGeneration) {
    faces = new Map();
    facesGeneration = generation;
    last = null;
  }
  if (last !== null && last.family === family && last.weight === weight && last.style === style) return last;
  const key = `${family}\n${weight}\n${style}`;
  let face = faces.get(key);
  if (face === undefined) {
    face = { family, weight, style, latin: LATIN_START.slice(), rest: new Map(), mixed: false, kerns: false, kernRows: [], kern: new Map(), hyphen: 0x2010 };
    if (faces.size >= FACES_LIMIT) faces.delete(faces.keys().next().value!);
  } else {
    faces.delete(key);
  }
  faces.set(key, face);
  return last = face;
}

/** How many faces' advances are held. */
export function _lineBoundsFacesForTests(): number {
  return faces.size;
}

/** The positive kerning, in ems of the left character's run, `right` takes after `left`, both set in `face`: in the
 *  metrics of the face that serves `left`, as layout reads it. */
function kernAfter(face: Advances, left: number, right: number): number {
  if (left < LATIN && right < LATIN) {
    const row = face.kernRows[left] ??= KERN_ROW.slice();
    const em = row[right];
    return em === em ? em : row[right] = kernRead(face, left, right);
  }
  const key = left * 0x110000 + right;
  let em = face.kern.get(key);
  if (em === undefined) {
    em = kernRead(face, left, right);
    if (face.kern.size >= KERN_LIMIT) face.kern.clear();
    face.kern.set(key, em);
  }
  return em;
}

/** {@link kernAfter}'s answer, asked of the face. */
function kernRead(face: Advances, left: number, right: number): number {
  const { family, weight, style } = face;
  const resolved = cachedFontVariant(family, weight, style);
  const metrics = glyphMetricsOf(resolved);
  if (!metrics) return 0;
  const served = left === 32 ? metrics : resolveGlyph(resolved, family, weight, style, left, false)?.metrics ?? metrics;
  return Math.max(0, served.kernOf(left, right)) / served.size;
}

/** How far `cp` advances in `face`, in ems, as layout measures it. */
function measure(face: Advances, cp: number): number {
  const { family, weight, style } = face;
  const resolved = cachedFontVariant(family, weight, style);
  const metrics = glyphMetricsOf(resolved);
  let em = 0;
  if (metrics && cp === 32) {
    const space = metrics.advanceOf(32);
    em = space === null ? 0.25 : space / metrics.size;
    if (metrics.kerns !== false) face.kerns = true;
  } else if (metrics) {
    // A soft hyphen draws a hyphen where a line wraps at it, the one layout picks.
    let hit: ResolvedGlyph | null | undefined;
    if (cp === 0xad) {
      const hyphen = softHyphenGlyph(resolved, family, weight, style);
      if (hyphen) face.hyphen = hyphen.cp;
      hit = hyphen?.hit;
    } else {
      hit = resolveGlyph(resolved, family, weight, style, cp, false);
    }
    if (hit) {
      em = hit.advance / hit.metrics.size;
      if (hit.metrics !== metrics) face.mixed = true;
      if (hit.metrics.kerns !== false) face.kerns = true;
    }
  }
  if (metrics && cp >= EMOJI) {
    const color = resolveColorCluster(resolved, family, weight, style, String.fromCodePoint(cp));
    if (color) {
      em = Math.max(em, color.advance / color.metrics.size);
      face.mixed = true;
    }
  }
  if (cp < LATIN) face.latin[cp] = em;
  else face.rest.set(cp, em);
  return em;
}

/** A row of {@link Advances.kernRows} before any pair in it is read. */
const KERN_ROW = new Float64Array(LATIN).fill(Number.NaN);

/** A face's `latin` before anything is measured. */
const LATIN_START = new Float64Array(LATIN).fill(Number.NaN);
LATIN_START.fill(REFUSED, 0, 32);
LATIN_START.fill(BREAK, 10, 14);
LATIN_START[0x85] = BREAK;

/** 1 for a letter or digit: before one a line can always end at white space. */
const LETTER = new Uint8Array(LATIN);
for (let c = 0; c < LATIN; c++) if (/[A-Za-z0-9]/.test(String.fromCharCode(c)) || c >= 0xc0) LETTER[c] = 1;

const letterLike = (c: number): boolean => (c < LATIN ? LETTER[c] === 1 : c >= 0x386 && c <= 0x481);

/** Whether a line can always end at white space after `c`: not after what opens a bracket or a quotation, which UAX #14
 *  keeps to what follows across spaces. */
const endsWord = (c: number): boolean => letterLike(c) || (c > 32 && c < 0x80 && c !== 0x28 && c !== 0x5b && c !== 0x7b);

/** Whether `c`, past the shaped scripts' start, is set by its own advance for all a shaper does: punctuation and symbols,
 *  CJK, Hangul syllables, and emoji. */
const setAlone = (c: number): boolean =>
  (c >= 0x2000 && c < 0x2c00) || (c >= 0x2e80 && c < 0xa4d0) || (c >= 0xac00 && c < 0xd7a4) || (c >= 0x1f000 && c < 0x20000);

/** `c`'s advance in `face`, or {@link BREAK} or {@link REFUSED}, for one `latin` does not answer. */
function classify(face: Advances, c: number, shaped: boolean): number {
  if (c < LATIN) return measure(face, c);
  if (c === 0x2028 || c === 0x2029) return BREAK;
  // Half a surrogate pair, a presentation selector, a private character; a script a shaper joins or reorders.
  if (c >= 0xd800 && c <= 0xffff) return REFUSED;
  if (shaped && c >= SHAPED_SCRIPTS && !setAlone(c)) return REFUSED;
  return face.rest.get(c) ?? measure(face, c);
}

/** The lines being filled, in world units: one object every call rewrites. `line` is what the last holds so far, `word`
 *  what has come since it could last end, `space` the white space after that, and `before` the character before it.
 *  `cr` is set just after a CR, whose LF is the same break. `left` is the character the next kerns against, set in
 *  `leftFace` at `leftSize`, and `leftKerns` whether that face may kern it. */
const tally = {
  lines: 1, line: 0, word: 0, widest: 0, wrapAt: Infinity, space: 0, before: 0, tabSize: 8, cr: false,
  left: 0, leftFace: null as Advances | null, leftSize: 0, leftKerns: false,
};

/** A mark that takes no width of its own, which kerning reads through, as layout's. */
const NONSPACING_MARK = /^[\p{Mn}\p{Me}]$/u;

/** Where {@link plainStretch} stopped, and the last character it read. */
const stretch = { end: 0, last: 0 };

/** The ems of the characters of `text` from `i` on that `latin` answers and are at least `least`, the first of them
 *  known to be: kept out of `addText`, whose size slowed this loop by a fifth. */
function plainStretch(text: string, i: number, latin: Float64Array, least: number): number {
  const n = text.length;
  let ems = 0;
  let c = text.charCodeAt(i);
  let em = latin[c];
  for (;;) {
    ems += em;
    stretch.last = c;
    if (++i === n) break;
    c = text.charCodeAt(i);
    if (c >= LATIN || c < least) break;
    em = latin[c];
    if (!(em >= 0)) break;
  }
  stretch.end = i;
  return ems;
}

/** Add `text` to the tally; false where it holds something with no cheap bound. Read into locals: this runs for every
 *  character of every text a pick boxes. */
function addText(text: string, face: Advances, size: number, spacing: number, shaped: boolean): boolean {
  const { latin } = face;
  const { wrapAt } = tally;
  const k = size * SHAPED, n = text.length;
  const wraps = wrapAt !== Infinity;
  let { lines, line, word, widest, space, before, cr, left, leftFace, leftSize, leftKerns } = tally;
  // What an unbroken stretch may hold and need nothing asked of it: all but white space where the text wraps.
  const least = wraps ? 33 : 32;
  for (let i = 0; i < n; i++) {
    let c = text.charCodeAt(i);
    let em = c < LATIN ? latin[c] : Number.NaN;
    // Most characters are read here, with no break between them to ask about.
    if (space === 0 && em >= 0 && c >= least && (!leftKerns || leftFace === face)) {
      const from = i;
      let ems = 0;
      let kern = 0;
      let next = c;
      if (!face.kerns) {
        ems = plainStretch(text, i, latin, least);
        i = stretch.end;
        c = stretch.last;
      } else {
        const rows = face.kernRows;
        let lead = leftKerns ? leftSize : 0;
        do {
          ems += em;
          c = next;
          // As below: a soft hyphen's hyphen kerns against the character before, which the next reads through to.
          if (c === 0xad) {
            if (lead > 0) kern += kernAfter(face, left, face.hyphen) * lead;
          } else {
            if (lead > 0) {
              const pair = left < LATIN ? rows[left]?.[c] ?? Number.NaN : Number.NaN;
              kern += (pair === pair ? pair : kernAfter(face, left, c)) * lead;
            }
            left = c;
            lead = size;
          }
          if (++i === n) break;
          next = text.charCodeAt(i);
          em = next < LATIN ? latin[next] : Number.NaN;
        } while (em >= 0 && next >= least);
        if (lead > 0) { leftFace = face; leftSize = lead; leftKerns = true; }
      }
      word += ems * k + (i - from) * spacing + kern;
      before = c;
      cr = false;
      i--;
      continue;
    }
    // A pair is one character.
    const cp = c >= 0xd800 && c < 0xdc00 ? text.codePointAt(i)! : c;
    if (!(em >= 0)) {
      if (em !== em) {
        if (cp > 0xffff) i++;
        em = classify(face, cp, shaped);
      }
      if (em === REFUSED) {
        if (c !== 9) return false;
        // A tab runs to the next stop, or past one it is too near to; a line may not be able to end beside it.
        const { tabSize } = tally;
        const blank = latin[32] >= 0 ? latin[32] : measure(face, 32);
        em = (tabSize + 0.5) * blank + (k > 0 ? (spacing * tabSize) / k : 0);
        leftKerns = false;
      }
      if (em === BREAK) {
        const lf = c === 10 && cr;
        cr = c === 13;
        leftKerns = false;
        if (lf) continue;
        if (word > wrapAt) lines += Math.ceil((2 * word) / wrapAt);
        if (line > 0 && line + word > wrapAt) { lines++; line = 0; }
        if (wraps ? word > widest : line + word > widest) widest = wraps ? word : line + word;
        lines++;
        line = word = space = before = 0;
        continue;
      }
    }
    cr = false;
    let kern = 0;
    if (c === 9 || !(leftKerns || face.kerns)) {
      // Kerning stops at a tab, and nothing in a face that never kerns is asked about it.
    } else if (cp === 0xad) {
      // Its hyphen kerns against the character before, and the character after reads through it.
      if (leftKerns) kern = kernAfter(leftFace!, left, face.hyphen) * leftSize;
    } else if (cp < 0x300 || !NONSPACING_MARK.test(String.fromCodePoint(cp))) {
      if (leftKerns) kern = kernAfter(leftFace!, left, cp) * leftSize;
      left = cp; leftFace = face; leftSize = size; leftKerns = face.kerns;
    }
    const advance = em * k + spacing + kern;
    if (!wraps) {
      word += advance;
    } else if (c === 32) {
      space += advance;
    } else {
      if (space > 0) {
        if (letterLike(c) && endsWord(before)) {
          if (word > wrapAt) lines += Math.ceil((2 * word) / wrapAt);
          if (line > 0 && line + word > wrapAt) { lines++; line = 0; }
          if (word > widest) widest = word;
          line += word + space;
          word = 0;
        } else {
          word += space;
        }
        space = 0;
      }
      before = c;
      word += advance;
    }
  }
  tally.lines = lines; tally.line = line; tally.word = word; tally.widest = widest; tally.space = space; tally.before = before;
  tally.cr = cr; tally.left = left; tally.leftFace = leftFace; tally.leftSize = leftSize; tally.leftKerns = leftKerns;
  return true;
}

/** What of a text node {@link textLineBounds} reads. */
export type TextBoundsPose = Pick<TextPose, 'x' | 'y' | 'width' | 'height' | 'text' | 'runs' | 'style' | 'verticalAlign' | 'fit'>;

const plain = (s: Pick<TextStyle, 'fontVariantCaps' | 'script'> | undefined): boolean =>
  s === undefined || (s.fontVariantCaps !== 'small-caps' && s.script === undefined);

/** `text` as `transform` draws it, or `null` where that depends on more than the text: past ASCII, on the language too. */
function cased(text: string, transform: TextStyle['textTransform'], lang: string | undefined): string | null {
  if (transform === undefined || transform === 'none') return text;
  if ((transform !== 'uppercase' && transform !== 'lowercase') || lang || /[^\x00-\x7f]/.test(text)) return null;
  return transform === 'uppercase' ? text.toUpperCase() : text.toLowerCase();
}

/**
 * A box holding every one of `pose`'s `textLineBoxes`, found without laying it
 * out, or `null` where only a layout can say. It is as near as a tenth wider
 * and half an em more, and for wrapped text as many lines taller as breaking
 * at those spaces alone costs; shrink-to-fit text is held to its box. `scale`
 * is as `textLineBoxes` takes it.
 */
export function textLineBounds(pose: TextBoundsPose, scale = 1): Rect | null {
  const s = pose.style;
  if (!plain(s)) return null;
  const size = resolveScreenLength(s?.fontSize ?? DEFAULT_TEXT_STYLE.fontSize, scale);
  const spacing = s?.letterSpacing === undefined ? 0 : resolveScreenLength(s.letterSpacing, scale);
  let pulled = Math.min(0, spacing) * pose.text.length;
  const shaped = registeredShaper() !== null;
  tally.lines = 1; tally.line = 0; tally.word = 0; tally.widest = 0; tally.space = 0; tally.before = 0;
  tally.cr = false; tally.left = 0; tally.leftFace = null; tally.leftKerns = false;
  tally.tabSize = Math.max(0, s?.tabSize ?? DEFAULT_TEXT_STYLE.tabSize);
  tally.wrapAt = s?.wrap === true ? Math.max(pose.width, 0) : Infinity;
  let tallest = size;
  let mixed = false;
  let units = pose.text.length;
  const runs = pose.runs;
  if (runs !== undefined && runs.length > 0) {
    units = 0;
    const face = { fontFamily: s?.fontFamily ?? DEFAULT_TEXT_STYLE.fontFamily, fontWeight: s?.fontWeight ?? DEFAULT_TEXT_STYLE.fontWeight, fontStyle: s?.fontStyle ?? DEFAULT_TEXT_STYLE.fontStyle };
    for (const run of runs) {
      if (!plain(run) || run.fontScale !== undefined) return null;
      const of = resolveRunFace(run as StyledRun, face);
      const own = run.fontSize === undefined ? size : resolveScreenLength(run.fontSize, scale);
      const gap = run.letterSpacing === undefined ? spacing : resolveScreenLength(run.letterSpacing, scale);
      pulled = Math.min(pulled, Math.min(0, gap) * pose.text.length);
      const shown = cased(run.text, run.textTransform ?? s?.textTransform, run.lang ?? s?.lang);
      if (shown === null) return null;
      const advances = advancesOf(of.fontFamily, of.fontWeight, of.fontStyle);
      if (!addText(shown, advances, own, Math.max(0, gap), shaped)) return null;
      mixed ||= advances.mixed;
      units += run.text.length;
      tallest = Math.max(tallest, own);
    }
    if (runs.length > 1) {
      mixed = true;
      // Kerning at a large run's size can carry a small run's glyph back over the large one, which then ends the line.
      pulled -= SHAPED_EM * tallest;
    }
  } else {
    const weight = s?.fontWeight;
    const face = advancesOf(
      s?.fontFamily ?? DEFAULT_TEXT_STYLE.fontFamily,
      weight === undefined ? 400 : typeof weight === 'number' ? weight : resolveRunFace(NO_RUN, { ...DEFAULT_TEXT_STYLE, fontWeight: weight }).fontWeight,
      s?.fontStyle ?? 'normal',
    );
    const shown = cased(pose.text, s?.textTransform, s?.lang);
    if (shown === null) return null;
    if (!addText(shown, face, size, Math.max(0, spacing), shaped)) return null;
    mixed = face.mixed;
  }
  // The last line closes as at a hard break, which adds the line after it, even after a CR.
  tally.cr = false;
  addText('\n', LAST, 0, 0, false);
  const { wrapAt } = tally;
  // A wrapped line is no wider than the box but for a word that is.
  const width = tally.widest + SHAPED_EM * tallest > wrapAt || wrapAt === Infinity ? tally.widest + SHAPED_EM * tallest : wrapAt;
  const lineHeight = tallest * ((s?.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight) + (mixed ? MIXED_EM : 0));
  const bound = placed(pose, width, Math.min(tally.lines - 1, units + 1) * lineHeight, -pulled);
  // Shrunk text lays out inside its box, but for tracking tighter than a glyph; a box nothing fits keeps the whole bound.
  return pose.fit === 'shrink' && pose.width > 0 && pose.height > 0 ? cut(bound, pose, -pulled) : bound;
}

/** `bound` cut to `pose`'s box grown by `grow` on each side. */
function cut(bound: Rect, pose: TextBoundsPose, grow: number): Rect {
  const x0 = Math.max(bound.x, pose.x - grow), x1 = Math.min(bound.x + bound.width, pose.x + pose.width + grow);
  const y0 = Math.max(bound.y, pose.y - grow), y1 = Math.min(bound.y + bound.height, pose.y + pose.height + grow);
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

const NO_RUN: StyledRun = { text: '' };
/** No face: what reads a hard break alone. */
const LAST: Advances = {
  family: '', weight: 400, style: 'normal', latin: LATIN_START, rest: new Map(), mixed: false, kerns: false, kernRows: [], kern: new Map(), hyphen: 0x2010,
};

/** A block at most `width` by `height`, set in `pose`'s box as its style aligns it. Tracking tighter than a glyph
 *  carries its line at most `pulled` either way. */
function placed(pose: TextBoundsPose, width: number, height: number, pulled: number): Rect {
  const W = pose.width, over = width - W;
  const align = pose.style?.align;
  let x0 = 0, x1 = width;
  if (align === 'right') {
    x0 = -over; x1 = W;
  } else if (align === 'center') {
    x0 = -over / 2; x1 = W + over / 2;
  } else if (align !== undefined && align !== 'left') {
    // Which edge depends on the direction the text reads in; a justified line fills the box.
    x0 = Math.min(0, -over); x1 = Math.max(width, W);
  }
  const v = pose.verticalAlign;
  const slack = pose.height - height;
  const y = v === 'center' ? slack / 2 : v === 'bottom' ? slack : 0;
  return { x: pose.x + x0 - pulled, y: pose.y + y, width: x1 - x0 + 2 * pulled, height };
}
