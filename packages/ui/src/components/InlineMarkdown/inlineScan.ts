/**
 * The tokens of a line of inline markdown, read in one pass from left to right. Code spans, `<kbd>` spans, escapes,
 * and whole links are units, read where they start. Each run of `*` or `~` is read once, its power to open and to
 * close decided once from the whole characters on either side of it, and a run that closes pairs with the nearest
 * run before it that opens, as a stack of delimiters pairs them. A pair takes two stars for strong text or one for
 * emphasis from the inner ends of both runs, and leaves the rest to an enclosing mark.
 *
 * Underscores are never emphasis: prose here names snake_case identifiers.
 */
import type { InlineToken } from './parseInline';

/** A run of one mark character `size` long, with `left` of its characters still unpaired. */
interface Run {
  readonly kind: 'run';
  readonly ch: '*' | '~';
  readonly size: number;
  readonly opens: boolean;
  readonly closes: boolean;
  left: number;
}

type Item = InlineToken | Run;

/** For each kind of closer, as {@link floorOf} numbers them, the depth of the opener stack below which nothing it
 *  could pair with is left. */
type Floors = number[];

/** Which floor a closing run reads: what it can pair with depends on its character, and for a star on its size
 *  modulo 3 and whether it opens too. */
const floorOf = (run: Run): number => (run.ch === '~' ? 0 : 1 + (run.size % 3) * 2 + (run.opens ? 1 : 0));

/**
 * Whether `opener` and `closer` may pair. Where either could have been the other, star runs whose sizes add to a
 * multiple of 3 do not, unless both are, so the middle star of `**a*x*b**` opens the emphasis rather than closing
 * a pair with the outer two: CommonMark's rule.
 */
const pairs = (opener: Run, closer: Run): boolean =>
  opener.ch === closer.ch
  && (closer.ch === '~' || !(opener.closes || closer.opens) || (opener.size + closer.size) % 3 !== 0
    || (opener.size % 3 === 0 && closer.size % 3 === 0));

const SPACE = /\s/;
const PUNCTUATION = /[\p{P}\p{S}]/u;
const ESCAPABLE = '`*~[]\\<';

/** What ends the punctuation after a closer short of a word: a code span, a `<kbd>` span, an escape, or a link
 *  label's end, none of which a glob reads on into. */
const PLAIN_STOP = '`<\\]';

/** Characters after an opener that do not count as punctuation, since they start a unit rather than a glob. */
const UNIT_START = '`<\\';

const isHigh = (u: number): boolean => u >= 0xd800 && u <= 0xdbff;
const isLow = (u: number): boolean => u >= 0xdc00 && u <= 0xdfff;
const codePointLength = (src: string, i: number): number => ((src.codePointAt(i) ?? 0) > 0xffff ? 2 : 1);

/** The token for a pair that took `used` characters of `ch`. */
const markType = (ch: Run['ch'], used: number): 'strong' | 'em' | 'del' => (ch === '~' ? 'del' : used === 2 ? 'strong' : 'em');

/** `items` as tokens: unpaired runs as their characters, side-by-side text joined, and no empty text. */
function finish(items: readonly Item[]): InlineToken[] {
  const out: InlineToken[] = [];
  for (const item of items) {
    const t: InlineToken = 'kind' in item ? { type: 'text', text: item.ch.repeat(item.left) } : item;
    const last = out[out.length - 1];
    if (t.type !== 'text') out.push(t);
    else if (last?.type === 'text') last.text += t.text;
    else if (t.text) out.push({ type: 'text', text: t.text });
  }
  return out;
}

export class InlineScan {
  private readonly labels = new Map<number, number>();
  private readonly hrefs = new Map<number, number>();
  private readonly src: string;
  private readonly safe: (href: string) => boolean;
  /** Where each `</kbd>` starts, in order, found on the first `<kbd>`. */
  private kbdCloses: number[] | undefined;
  /** For each place, the first place from it that is not glob punctuation, found on the first closer after some. */
  private plainFrom: Int32Array | undefined;

  /** `safe` says whether a link's address may stay a link; a link it refuses reads as its label alone. */
  constructor(src: string, safe: (href: string) => boolean) {
    this.src = src;
    this.safe = safe;
  }

  /** The tokens of the text from `lo` to `hi`, read as a line of its own. */
  read(lo = 0, hi = this.src.length): InlineToken[] {
    const src = this.src;
    const items: Item[] = [];
    // Where each run that may still open sits in `items`, innermost last.
    const openers: number[] = [];
    const floors: Floors = [0, 0, 0, 0, 0, 0, 0];
    let at = lo;
    const text = (to: number): void => {
      if (to > at) items.push({ type: 'text', text: src.slice(at, to) });
    };
    let p = lo;
    while (p < hi) {
      const c = src[p];
      if (c === '*' || c === '~') {
        let e = p + 1;
        while (e < hi && src[e] === c) e++;
        if (c === '~' && e - p < 2) {
          p = e;
          continue;
        }
        text(p);
        const run: Run = { kind: 'run', ch: c, size: e - p, left: e - p, opens: this.opens(p, e, lo, hi), closes: this.closes(p, e, lo, hi) };
        if (run.closes) pair(run, items, openers, floors);
        if (run.left > 0) {
          items.push(run);
          if (run.opens && run.left >= need(c)) openers.push(items.length - 1);
        }
        at = p = e;
        continue;
      }
      const end = this.unit(p, hi, items, text);
      if (end < 0) p += 1;
      else at = p = end;
    }
    text(hi);
    return finish(items);
  }

  /**
   * Whether the run from `p` to `e` opens: against a non-space, and before punctuation only after a space or the
   * line's start, so `a * b` and globs such as `src/*.ts` stay as written. A code span, a `<kbd>` span, or an
   * escape after it is no punctuation.
   */
  private opens(p: number, e: number, lo: number, hi: number): boolean {
    if (e >= hi) return false;
    const next = String.fromCodePoint(this.src.codePointAt(e) ?? 0);
    if (SPACE.test(next)) return false;
    if (UNIT_START.includes(next) || p === lo || SPACE.test(this.before(p, lo))) return true;
    return !PUNCTUATION.test(next);
  }

  /**
   * Whether the run from `p` to `e` closes: after a non-space, and after punctuation only where no word follows the
   * punctuation after it, so the star in `*.ts;*.js` stays part of the glob. A star after `/` is a wildcard unless
   * only punctuation runs on to the line's end, so `src/* to` keeps its star. A code span or a `<kbd>` span before
   * it counts as no punctuation.
   */
  private closes(p: number, e: number, lo: number, hi: number): boolean {
    if (p === lo) return false;
    const before = this.before(p, lo);
    if (SPACE.test(before)) return false;
    if (before === '/' && this.src[p] === '*') return this.plainAt(e) >= hi;
    if (!PUNCTUATION.test(before) || before === '`' || before === '>') return true;
    const after = this.plainAt(e);
    return after >= hi || SPACE.test(this.src[after]) || PLAIN_STOP.includes(this.src[after]);
  }

  /** The whole character before `p`. */
  private before(p: number, lo: number): string {
    const src = this.src;
    const start = p - 2 >= lo && isLow(src.charCodeAt(p - 1)) && isHigh(src.charCodeAt(p - 2)) ? p - 2 : p - 1;
    return String.fromCodePoint(src.codePointAt(start) ?? 0);
  }

  /**
   * Reads the unit at `p` into `items`, first ending the text before it with `text`, and answers where it ends;
   * -1 where none starts. A link whose address `safe` refuses gives its label's tokens in its place.
   */
  private unit(p: number, hi: number, items: Item[], text: (to: number) => void): number {
    const src = this.src;
    switch (src[p]) {
      case '`': {
        const j = src.indexOf('`', p + 1);
        if (j <= p + 1 || j >= hi) return -1;
        text(p);
        items.push({ type: 'code', text: src.slice(p + 1, j) });
        return j + 1;
      }
      case '<': {
        const end = this.kbdEnd(p);
        if (end < 0 || end > hi) return -1;
        text(p);
        items.push({ type: 'keys', chord: src.slice(p + 5, end - 6) });
        return end;
      }
      case '\\': {
        if (p + 1 >= hi || !ESCAPABLE.includes(src[p + 1])) return -1;
        text(p);
        items.push({ type: 'text', text: src[p + 1] });
        return p + 2;
      }
      case '[':
        return this.link(p, hi, items, text);
      default:
        return -1;
    }
  }

  private link(p: number, hi: number, items: Item[], text: (to: number) => void): number {
    const src = this.src;
    const first = this.labelUnitEnd(p + 1);
    if (first < 0) return -1;
    const labelEnd = this.walk(first);
    if (src[labelEnd] !== ']' || src[labelEnd + 1] !== '(') return -1;
    const hrefEnd = this.href(labelEnd + 2);
    if (hrefEnd < 0 || hrefEnd >= hi) return -1;
    text(p);
    const href = src.slice(labelEnd + 2, hrefEnd);
    const children = this.read(p + 1, labelEnd);
    if (this.safe(href)) items.push({ type: 'link', href, children });
    else items.push(...children);
    return hrefEnd + 1;
  }

  /**
   * Where the unit of a link label's text at `i` ends, or -1 where the label cannot go on: a backslash pair, a code
   * span, a `<kbd>` span, and a pair of brackets are units, so none can hold the label's `]`; a backtick that a later
   * one would pair with but cannot, as in two side by side, ends the label.
   */
  private labelUnitEnd(i: number): number {
    const src = this.src;
    if (i >= src.length) return -1;
    const c = src[i];
    if (c === '\\') return i + 1 < src.length ? i + 1 + codePointLength(src, i + 1) : -1;
    if (c === '`') {
      const j = src.indexOf('`', i + 1);
      return j < 0 ? i + 1 : j > i + 1 ? j + 1 : -1;
    }
    if (c === '<') {
      const k = this.kbdEnd(i);
      if (k >= 0) return k;
    }
    if (c === '[') return this.bracketAfter(this.walk(i + 1));
    if (c === ']') return -1;
    return i + codePointLength(src, i);
  }

  /** Where a `<kbd>` span opening at `p` ends, past its `</kbd>`, or -1 where none opens there. */
  private kbdEnd(p: number): number {
    const src = this.src;
    if (!src.startsWith('<kbd>', p)) return -1;
    if (this.kbdCloses === undefined) {
      this.kbdCloses = [];
      for (let j = src.indexOf('</kbd>'); j >= 0; j = src.indexOf('</kbd>', j + 1)) this.kbdCloses.push(j);
    }
    const closes = this.kbdCloses;
    let lo = 0;
    let hi = closes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (closes[mid] < p + 5) lo = mid + 1;
      else hi = mid;
    }
    const j = lo < closes.length ? closes[lo] : -1;
    return j > p + 5 ? j + 6 : -1;
  }

  /** Past a pair of brackets in a label whose text ran out at `close`, or -1 where that is no `]`, or where the pair
   *  is a link itself, which no label holds. */
  private bracketAfter(close: number): number {
    const src = this.src;
    if (src[close] !== ']') return -1;
    return src[close + 1] === '(' && this.href(close + 2) >= 0 ? -1 : close + 1;
  }

  /**
   * From `i`, a place a link label's text has reached, where the label runs out, past any pairs of brackets inside
   * it. Each place passed on the way is given the same answer, so a run of openers with no closer costs one walk.
   */
  private walk(i: number): number {
    const memo = this.labels;
    // The brackets a label's text is inside, innermost last, each with the places its outer text passed.
    const frames: { open: number; passed: number[] }[] = [];
    let passed: number[] = [];
    for (;;) {
      let answer = memo.get(i);
      if (answer === undefined) {
        if (this.src[i] === '[') {
          passed.push(i);
          frames.push({ open: i, passed });
          passed = [];
          i += 1;
          continue;
        }
        passed.push(i);
        const next = this.labelUnitEnd(i);
        if (next >= 0) {
          i = next;
          continue;
        }
        answer = i;
      }
      for (;;) {
        for (const at of passed) memo.set(at, answer);
        const frame = frames.pop();
        if (frame === undefined) return answer;
        passed = frame.passed;
        const end = this.bracketAfter(answer);
        if (end >= 0) {
          i = end;
          break;
        }
        answer = frame.open;
      }
    }
  }

  /** The first place at or after `i` that is not punctuation, or is one of {@link PLAIN_STOP}, read by whole
   *  characters. */
  private plainAt(i: number): number {
    const src = this.src;
    if (this.plainFrom === undefined) {
      const from = new Int32Array(src.length + 1);
      from[src.length] = src.length;
      for (let j = src.length - 1; j >= 0; ) {
        const start = j > 0 && isLow(src.charCodeAt(j)) && isHigh(src.charCodeAt(j - 1)) ? j - 1 : j;
        const c = String.fromCodePoint(src.codePointAt(start) ?? 0);
        const plain = PUNCTUATION.test(c) && !PLAIN_STOP.includes(c) ? from[j + 1] : start;
        for (let k = start; k <= j; k++) from[k] = plain;
        j = start - 1;
      }
      this.plainFrom = from;
    }
    return this.plainFrom[i];
  }

  /** Where a link address starting at `h` ends, at its closing parenthesis, or -1. It may hold one level of
   *  balanced parentheses, as a Wikipedia page's often does. */
  private href(h: number): number {
    const known = this.hrefs.get(h);
    if (known !== undefined) return known;
    const src = this.src;
    const plain = (c: string | undefined): boolean => c !== undefined && c !== '(' && c !== ')' && !SPACE.test(c);
    let k = h;
    for (;;) {
      if (plain(src[k])) k++;
      else if (src[k] === '(') {
        let g = k + 1;
        while (plain(src[g])) g++;
        if (src[g] !== ')') break;
        k = g + 1;
      } else break;
    }
    const end = k > h && src[k] === ')' ? k : -1;
    this.hrefs.set(h, end);
    return end;
  }
}

/** How many characters of `ch` a pair takes at least. */
function need(ch: Run['ch']): number {
  return ch === '~' ? 2 : 1;
}

/**
 * Pairs the closing `run` with the openers before it, nearest first, wrapping what lies between each pair in a mark.
 * Openers passed over on the way can no longer close anything and fall out of the stack.
 */
function pair(run: Run, items: Item[], openers: number[], floors: Floors): void {
  const { ch } = run;
  const floor = floorOf(run);
  while (run.left >= need(ch)) {
    let k = openers.length - 1;
    while (k >= floors[floor] && !pairs(items[openers[k]] as Run, run)) k--;
    if (k < floors[floor]) {
      // Nothing below here pairs with a closer of this kind, so the next one need not look again.
      floors[floor] = openers.length;
      return;
    }
    const at = openers[k];
    const opener = items[at] as Run;
    const used = ch === '~' || (opener.left >= 2 && run.left >= 2) ? 2 : 1;
    const children = finish(items.splice(at + 1));
    opener.left -= used;
    run.left -= used;
    openers.length = k + 1;
    if (opener.left < need(ch)) {
      openers.pop();
      if (opener.left === 0) items.pop();
    }
    for (let f = 0; f < floors.length; f++) floors[f] = Math.min(floors[f], openers.length);
    items.push({ type: markType(ch, used), children });
  }
}
