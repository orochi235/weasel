/**
 * The marks of a line of inline markdown, found by one walk that remembers, for every place a mark's text can
 * reach, where that text closes or that it cannot. A mark's text is read the same way from wherever it is entered,
 * so a second opener reaching a place the first already walked past has its answer there, and a run of openers
 * with no closer costs one walk rather than one walk each.
 *
 * Underscores are never emphasis: prose here names snake_case identifiers.
 */

/** One mark found at `start`, ending before `end`; `body` is its text and `href` a link's address. */
export type InlineMatch =
  | { kind: 'code' | 'keys' | 'both' | 'strong' | 'em' | 'del' | 'escaped'; start: number; end: number; body: string }
  | { kind: 'link'; start: number; end: number; body: string; href: string };

/** How a mark's text reads: the characters it stops at, and the mark that closes it. `last` closes it at the end of
 *  a longer run of its character, so `**bold *em***` gives its third star to the emphasis inside. */
interface Body {
  readonly stop: string;
  readonly close: string;
  readonly last?: boolean;
}

const BOTH: Body = { stop: '', close: '***' };
const STRONG: Body = { stop: '', close: '**', last: true };
const EM: Body = { stop: '*', close: '*' };
const DEL: Body = { stop: '', close: '~~', last: true };
const LABEL: Body = { stop: ']', close: '' };

const SPACE = /\s/;
const PUNCTUATION = /[\p{P}\p{S}]/u;
const ESCAPABLE = '`*~[]\\<';

const codePointLength = (src: string, i: number): number => ((src.codePointAt(i) ?? 0) > 0xffff ? 2 : 1);

/**
 * Whether a mark `len` long at `p` opens: against a non-space, and before punctuation only after a space or the
 * line's start, so `a * b` and globs such as `src/*.ts` stay as written. `refuse` is what may not follow it.
 */
function opensAt(src: string, p: number, len: number, refuse: (c: string) => boolean): boolean {
  const cp = src.codePointAt(p + len);
  if (cp === undefined) return false;
  const next = String.fromCodePoint(cp);
  if (refuse(next)) return next === '`' || next === '<' || next === '\\';
  if (p === 0 || SPACE.test(src[p - 1])) return true;
  return next === '`' || next === '<' || next === '\\' || !PUNCTUATION.test(next);
}

/** What ends the punctuation after a closer short of a word: a code span, a `<kbd>` span, an escape, or a link
 *  label's end, none of which a glob reads on into. */
const PLAIN_STOP = '`<\\]';

const spaceRefused = (c: string): boolean => SPACE.test(c);
const spaceOrStarRefused = (c: string): boolean => c === '*' || SPACE.test(c);

export class InlineScan {
  private readonly ends = new Map<Body, Map<number, number>>();
  private readonly hrefs = new Map<number, number>();
  private readonly src: string;
  /** Where each `</kbd>` starts, in order, found on the first `<kbd>`. */
  private kbdCloses: number[] | undefined;
  /** For each place, the first place from it that is not glob punctuation, found on the first closer after some. */
  private plainFrom: Int32Array | undefined;

  constructor(src: string) {
    this.src = src;
  }

  /** The mark starting at `p`, if one does, trying them in precedence order. */
  matchAt(p: number): InlineMatch | null {
    const src = this.src;
    switch (src[p]) {
      case '`': {
        const j = src.indexOf('`', p + 1);
        return j > p + 1 ? { kind: 'code', start: p, end: j + 1, body: src.slice(p + 1, j) } : null;
      }
      case '<': {
        const end = this.kbdEnd(p);
        return end < 0 ? null : { kind: 'keys', start: p, end, body: src.slice(p + 5, end - 6) };
      }
      case '*':
        return this.mark('both', BOTH, p, spaceRefused) ?? this.mark('strong', STRONG, p, spaceRefused)
          ?? this.mark('em', EM, p, spaceOrStarRefused);
      case '~':
        return this.mark('del', DEL, p, spaceRefused);
      case '[':
        return this.link(p);
      case '\\':
        return p + 1 < src.length && ESCAPABLE.includes(src[p + 1])
          ? { kind: 'escaped', start: p, end: p + 2, body: src[p + 1] }
          : null;
      default:
        return null;
    }
  }

  /**
   * Where the unit of a mark's text at `i` ends, or -1 where text cannot go on: a backslash pair is one unit, and a
   * code span, a `<kbd>` span, and outside a link's label a whole link are others, so none can hold the close; a
   * backtick that a later one would pair with but cannot, as in two side by side, ends the text. In emphasis, strong
   * text is one more, and a star that cannot open, as in a glob, is text. In a label, a pair of brackets is one.
   */
  private unitEnd(i: number, body: Body): number {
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
    if (c === '[') {
      if (body === LABEL) return this.bracketEnd(i);
      const link = this.link(i);
      if (link !== null) return link.end;
    }
    if (c === '*' && body === EM) {
      const strong = this.mark('strong', STRONG, i, spaceRefused);
      if (strong !== null) return strong.end;
      if (!opensAt(src, i, 1, spaceOrStarRefused)) return i + 1;
    }
    if (body.stop.includes(c)) return -1;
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

  private mark(kind: 'both' | 'strong' | 'em' | 'del', body: Body, p: number, refuse: (c: string) => boolean): InlineMatch | null {
    const len = body.close.length;
    if (!this.src.startsWith(body.close, p) || !opensAt(this.src, p, len, refuse)) return null;
    const first = this.unitEnd(p + len, body);
    if (first < 0) return null;
    const close = this.walk(body, first);
    return close < 0 ? null : { kind, start: p, end: close + len, body: this.src.slice(p + len, close) };
  }

  /** Where a pair of brackets opening at `i` inside a link's label ends, past its `]`, or -1. */
  private bracketEnd(i: number): number {
    return this.bracketAfter(this.walk(LABEL, i + 1));
  }

  /** Past a pair of brackets in a label whose text ran out at `close`, or -1 where that is no `]`, or where the pair
   *  is a link itself, which no label holds. */
  private bracketAfter(close: number): number {
    const src = this.src;
    if (src[close] !== ']') return -1;
    return src[close + 1] === '(' && this.href(close + 2) >= 0 ? -1 : close + 1;
  }

  private link(p: number): InlineMatch | null {
    const src = this.src;
    const first = this.unitEnd(p + 1, LABEL);
    if (first < 0) return null;
    const labelEnd = this.walk(LABEL, first);
    if (src[labelEnd] !== ']' || src[labelEnd + 1] !== '(') return null;
    const hrefEnd = this.href(labelEnd + 2);
    if (hrefEnd < 0) return null;
    return { kind: 'link', start: p, end: hrefEnd + 1, body: src.slice(p + 1, labelEnd), href: src.slice(labelEnd + 2, hrefEnd) };
  }

  /**
   * From `i`, a place a mark's text has reached, where `body` closes, or -1 where it cannot; for a link's label,
   * where the label runs out, past any pairs of brackets inside it. Each place passed on the way is given the same
   * answer.
   */
  private walk(body: Body, i: number): number {
    let memo = this.ends.get(body);
    if (memo === undefined) this.ends.set(body, (memo = new Map()));
    // The brackets a label's text is inside, innermost last, each with the places its outer text passed.
    const frames: { open: number; passed: number[] }[] = [];
    let passed: number[] = [];
    for (;;) {
      let answer = memo.get(i);
      if (answer === undefined) {
        if (body === LABEL && this.src[i] === '[') {
          passed.push(i);
          frames.push({ open: i, passed });
          passed = [];
          i += 1;
          continue;
        }
        passed.push(i);
        if (body.close && this.src.startsWith(body.close, i) && this.closesAt(i, body)) {
          answer = body.last ? this.runEnd(i) - body.close.length : i;
        } else {
          const next = this.unitEnd(i, body);
          if (next >= 0) {
            i = next;
            continue;
          }
          answer = body.close ? -1 : i;
        }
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


  /**
   * Whether `body`'s close at `i` closes it: after a non-space, and after punctuation only where no word follows the
   * punctuation after it, so the star in `*.ts;*.js` or `src/*.ts` stays part of the glob. A code span or a `<kbd>`
   * span before it counts as no punctuation, as one after an opener does.
   */
  private closesAt(i: number, body: Body): boolean {
    const src = this.src;
    const before = src[i - 1];
    if (SPACE.test(before)) return false;
    if (!PUNCTUATION.test(before) || before === '`' || before === '>') return true;
    const after = this.plainAt(body.last ? this.runEnd(i) : i + body.close.length);
    return after >= src.length || SPACE.test(src[after]) || PLAIN_STOP.includes(src[after]);
  }

  /** The first place at or after `i` that is not punctuation, or is one of {@link PLAIN_STOP}. */
  private plainAt(i: number): number {
    const src = this.src;
    if (this.plainFrom === undefined) {
      const from = new Int32Array(src.length + 1);
      from[src.length] = src.length;
      for (let j = src.length - 1; j >= 0; j--) {
        from[j] = PUNCTUATION.test(src[j]) && !PLAIN_STOP.includes(src[j]) ? from[j + 1] : j;
      }
      this.plainFrom = from;
    }
    return this.plainFrom[i];
  }

  /** Where the run of the character at `i` ends. */
  private runEnd(i: number): number {
    let j = i;
    while (this.src[j] === this.src[i]) j++;
    return j;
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
