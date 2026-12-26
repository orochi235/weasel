/**
 * A Type 2 charstring interpreter for `CFF2` glyphs: paths, hints (counted and skipped), flex, subroutines, and the
 * variation operators `blend` and `vsindex`. CFF2 charstrings carry no width and no `endchar`; a glyph ends with its
 * charstring, and each contour closes where the next begins or the glyph ends.
 */

/** The part of opentype.js's `Path` a cubic outline is drawn with. */
export interface CubicSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  closePath(): void;
}

/** What a glyph's charstring may reach besides itself. */
export interface CharstringContext {
  globalSubrs: readonly (readonly [number, number])[];
  localSubrs: readonly (readonly [number, number])[];
  /** The ItemVariationData a charstring starts blending from: its Private DICT's `vsindex`, or 0. */
  vsindex: number;
  /** How much of each region an ItemVariationData names applies at the instance; `null` for one the store lacks. */
  regions: (outer: number) => readonly number[] | null;
}

/** CFF2's argument stack limit. */
const STACK_LIMIT = 513;
/** How deep subroutine calls may nest (the Type 2 limit). */
const NESTING_LIMIT = 10;
/** How many operands and operators one glyph may interpret, subroutines included, before it counts as damaged: an
 *  honest glyph reads a few hundred. */
const WORK_LIMIT = 1 << 18;

/** Operand counts of the flex operators, `12 34` to `12 37`. */
const FLEX_OPERANDS: Readonly<Record<number, number>> = { 34: 7, 35: 13, 36: 9, 37: 11 };

/** What an operator leaves the interpreter to do next. */
const Flow = { Continue: 0, Return: 1, End: 2 } as const;
type Flow = (typeof Flow)[keyof typeof Flow];

const damaged = (what: string): Error => new Error(`its CFF2 charstring is damaged: ${what}`);

/** The subroutine bias the Type 2 format gives a subroutine INDEX of `count` items. */
const biasOf = (count: number): number => (count < 1240 ? 107 : count < 33900 ? 1131 : 32768);

/** Interprets the charstring at `[start, end)` of `cff`, drawing it into `path` scaled by `scale` and y down. Throws
 *  when it cannot be read. */
export function drawCharstring(
  cff: DataView, charString: readonly [number, number], ctx: CharstringContext, scale: number, path: CubicSink,
): void {
  if (charString[1] > cff.byteLength) throw damaged('it runs past the table');
  const pen = new Pen(scale, path);
  new Interpreter(cff, ctx, pen).run(charString, 0);
  pen.end();
}

/** The current point and the path it draws, in font units relative moves. */
class Pen {
  x = 0;
  y = 0;
  private open = false;

  constructor(private readonly scale: number, private readonly path: CubicSink) {}

  private at(px: number, py: number): [number, number] {
    return [px * this.scale, -py * this.scale];
  }

  moveTo(dx: number, dy: number): void {
    if (this.open) this.path.closePath();
    this.x += dx;
    this.y += dy;
    this.path.moveTo(...this.at(this.x, this.y));
    this.open = true;
  }

  lineTo(dx: number, dy: number): void {
    if (!this.open) throw damaged('it draws before it moves');
    this.x += dx;
    this.y += dy;
    this.path.lineTo(...this.at(this.x, this.y));
  }

  curveTo(dx1: number, dy1: number, dx2: number, dy2: number, dx3: number, dy3: number): void {
    if (!this.open) throw damaged('it draws before it moves');
    const x1 = this.x + dx1;
    const y1 = this.y + dy1;
    const x2 = x1 + dx2;
    const y2 = y1 + dy2;
    this.x = x2 + dx3;
    this.y = y2 + dy3;
    this.path.bezierCurveTo(...this.at(x1, y1), ...this.at(x2, y2), ...this.at(this.x, this.y));
  }

  end(): void {
    if (this.open) this.path.closePath();
    this.open = false;
  }
}

class Interpreter {
  private readonly stack: number[] = [];
  private stems = 0;
  private work = WORK_LIMIT;
  private scalars: readonly number[];

  constructor(private readonly cff: DataView, private readonly ctx: CharstringContext, private readonly pen: Pen) {
    const scalars = ctx.regions(ctx.vsindex);
    if (!scalars) throw damaged(`its Private DICT names variation data ${ctx.vsindex}, which the store lacks`);
    this.scalars = scalars;
  }

  /** Interprets the bytes `[from, to)`; true once an operator ends the glyph. */
  run([from, to]: readonly [number, number], depth: number): boolean {
    const { cff, stack } = this;
    let i = from;
    const byte = (): number => {
      if (i >= to) throw damaged('it is cut off inside an operand');
      return cff.getUint8(i++);
    };
    while (i < to) {
      if (--this.work < 0) throw damaged('it runs past its work budget');
      const b0 = byte();
      if (b0 >= 32 || b0 === 28) {
        if (b0 === 28) stack.push(((byte() << 8) | byte()) << 16 >> 16);
        else if (b0 <= 246) stack.push(b0 - 139);
        else if (b0 <= 250) stack.push((b0 - 247) * 256 + byte() + 108);
        else if (b0 <= 254) stack.push(-(b0 - 251) * 256 - byte() - 108);
        else stack.push(((byte() << 24) | (byte() << 16) | (byte() << 8) | byte()) / 65536);
        if (stack.length > STACK_LIMIT) throw damaged('its argument stack overflows');
      } else if (b0 === 12) {
        this.flex(byte());
      } else if (b0 === 19 || b0 === 20) {
        // hintmask, cntrmask: operands before the first mask are an implied vstem; the mask holds a bit a stem.
        this.stems += stack.length >> 1;
        stack.length = 0;
        i += (this.stems + 7) >> 3;
        if (i > to) throw damaged('it is cut off inside a hint mask');
      } else {
        const flow = this.op(b0, depth);
        if (flow !== Flow.Continue) return flow === Flow.End;
      }
    }
    return false;
  }

  private need(n: number, op: string): void {
    if (this.stack.length < n) throw damaged(`${op} has ${this.stack.length} operands`);
  }

  /** Runs operator `code`, which takes no further bytes. */
  private op(code: number, depth: number): Flow {
    const { stack: s, pen } = this;
    switch (code) {
      case 1: case 3: case 18: case 23: // hstem, vstem, hstemhint, vstemhint
        this.stems += s.length >> 1;
        break;
      case 4: this.need(1, 'vmoveto'); pen.moveTo(0, s[s.length - 1]!); break;
      case 5: this.lines(); break;
      case 6: case 7: this.axisLines(code === 6); break;
      case 8: this.curves(); break;
      case 10: case 29: return this.call(code === 10, depth);
      case 11: return Flow.Return; // return, which CFF2 drops; a subroutine also ends with its bytes
      case 14: return Flow.End; // endchar, which CFF2 drops; nothing after it draws
      case 15: this.vsindex(); return Flow.Continue;
      case 16: this.blend(); return Flow.Continue;
      case 21: this.need(2, 'rmoveto'); pen.moveTo(s[s.length - 2]!, s[s.length - 1]!); break;
      case 22: this.need(1, 'hmoveto'); pen.moveTo(s[s.length - 1]!, 0); break;
      case 24: this.curveLine(); break;
      case 25: this.lineCurve(); break;
      case 26: case 27: this.alignedCurves(code === 27); break;
      case 30: case 31: this.alternatingCurves(code === 31); break;
      default: throw damaged(`it holds the reserved operator ${code}`);
    }
    s.length = 0;
    return Flow.Continue;
  }

  private call(local: boolean, depth: number): Flow {
    this.need(1, local ? 'callsubr' : 'callgsubr');
    const subrs = local ? this.ctx.localSubrs : this.ctx.globalSubrs;
    const index = this.stack.pop()! + biasOf(subrs.length);
    const subr = subrs[index];
    if (!subr) throw damaged(`it calls subroutine ${index}, which the font does not hold`);
    if (depth >= NESTING_LIMIT) throw damaged('its subroutines nest too deep');
    return this.run(subr, depth + 1) ? Flow.End : Flow.Continue;
  }

  /** `vsindex`: the ItemVariationData whose regions the blends after it read. */
  private vsindex(): void {
    this.need(1, 'vsindex');
    const index = this.stack.pop()!;
    const scalars = this.ctx.regions(index);
    if (!scalars) throw damaged(`vsindex names variation data ${index}, which the store lacks`);
    this.scalars = scalars;
  }

  /** `blend`: n default values, then each one's delta per region, become the n values at the instance. */
  private blend(): void {
    const s = this.stack;
    this.need(1, 'blend');
    const n = s.pop()!;
    const k = this.scalars.length;
    if (!Number.isInteger(n) || n < 0) throw damaged(`blend names ${n} values`);
    this.need(n * (k + 1), 'blend');
    const base = s.length - n * (k + 1);
    for (let i = 0; i < n; i++) {
      let v = s[base + i]!;
      for (let r = 0; r < k; r++) v += s[base + n + i * k + r]! * this.scalars[r]!;
      s[base + i] = v;
    }
    s.length = base + n;
  }

  /** `rlineto`. */
  private lines(): void {
    const s = this.stack;
    this.need(2, 'rlineto');
    if (s.length % 2) throw damaged('rlineto has an odd number of operands');
    for (let i = 0; i < s.length; i += 2) this.pen.lineTo(s[i]!, s[i + 1]!);
  }

  /** `hlineto` (`horizontalFirst`) and `vlineto`: lines turning between the axes. */
  private axisLines(horizontalFirst: boolean): void {
    this.need(1, horizontalFirst ? 'hlineto' : 'vlineto');
    let horizontal = horizontalFirst;
    for (const d of this.stack) {
      if (horizontal) this.pen.lineTo(d, 0);
      else this.pen.lineTo(0, d);
      horizontal = !horizontal;
    }
  }

  /** `rrcurveto`. */
  private curves(): void {
    const s = this.stack;
    this.need(6, 'rrcurveto');
    if (s.length % 6) throw damaged('rrcurveto has a partial curve');
    for (let i = 0; i < s.length; i += 6) this.curveAt(i);
  }

  private curveAt(i: number): void {
    const s = this.stack;
    this.pen.curveTo(s[i]!, s[i + 1]!, s[i + 2]!, s[i + 3]!, s[i + 4]!, s[i + 5]!);
  }

  /** `rcurveline`: curves, then a line. */
  private curveLine(): void {
    const s = this.stack;
    this.need(8, 'rcurveline');
    if ((s.length - 2) % 6) throw damaged('rcurveline has a partial curve');
    let i = 0;
    for (; i < s.length - 2; i += 6) this.curveAt(i);
    this.pen.lineTo(s[i]!, s[i + 1]!);
  }

  /** `rlinecurve`: lines, then a curve. */
  private lineCurve(): void {
    const s = this.stack;
    this.need(8, 'rlinecurve');
    if ((s.length - 6) % 2) throw damaged('rlinecurve has a partial line');
    let i = 0;
    for (; i < s.length - 6; i += 2) this.pen.lineTo(s[i]!, s[i + 1]!);
    this.curveAt(i);
  }

  /** `vvcurveto` and `hhcurveto` (`horizontal`): curves leaving and arriving along one axis, an odd operand first
   *  bending the first curve's start off it. */
  private alignedCurves(horizontal: boolean): void {
    const s = this.stack;
    this.need(4, horizontal ? 'hhcurveto' : 'vvcurveto');
    let i = 0;
    let lead = 0;
    if (s.length % 4 === 1) lead = s[i++]!;
    else if (s.length % 4) throw damaged('a curve operator has a partial curve');
    for (; i < s.length; i += 4) {
      if (horizontal) this.pen.curveTo(s[i]!, lead, s[i + 1]!, s[i + 2]!, s[i + 3]!, 0);
      else this.pen.curveTo(lead, s[i]!, s[i + 1]!, s[i + 2]!, 0, s[i + 3]!);
      lead = 0;
    }
  }

  /** `hvcurveto` (`horizontalFirst`) and `vhcurveto`: curves turning between the axes, the last taking a fifth
   *  operand. */
  private alternatingCurves(horizontalFirst: boolean): void {
    const s = this.stack;
    this.need(4, horizontalFirst ? 'hvcurveto' : 'vhcurveto');
    if (s.length % 4 > 1) throw damaged('a curve operator has a partial curve');
    let horizontal = horizontalFirst;
    for (let i = 0; i + 4 <= s.length; i += 4) {
      const last = i + 4 === s.length - 1 ? s[i + 4]! : 0;
      if (horizontal) this.pen.curveTo(s[i]!, 0, s[i + 1]!, s[i + 2]!, last, s[i + 3]!);
      else this.pen.curveTo(0, s[i]!, s[i + 1]!, s[i + 2]!, s[i + 3]!, last);
      horizontal = !horizontal;
    }
  }

  /** The flex operators, each two curves; the depth operand of `flex` is a hint, and ignored. */
  private flex(code: number): void {
    const { stack: s, pen } = this;
    const n = FLEX_OPERANDS[code];
    if (n === undefined) throw damaged(`it holds the reserved operator 12 ${code}`);
    if (s.length !== n) throw damaged(`flex operator 12 ${code} has ${s.length} operands`);
    const [x0, y0] = [pen.x, pen.y];
    if (code === 34) { // hflex
      pen.curveTo(s[0]!, 0, s[1]!, s[2]!, s[3]!, 0);
      pen.curveTo(s[4]!, 0, s[5]!, -s[2]!, s[6]!, 0);
    } else if (code === 35) { // flex
      this.curveAt(0);
      this.curveAt(6);
    } else if (code === 36) { // hflex1: the second curve ends level with the first's start
      pen.curveTo(s[0]!, s[1]!, s[2]!, s[3]!, s[4]!, 0);
      pen.curveTo(s[5]!, 0, s[6]!, s[7]!, s[8]!, -(s[1]! + s[3]! + s[7]!));
    } else { // flex1: the last operand runs along whichever axis the curves travel further
      let dx = 0;
      let dy = 0;
      for (let i = 0; i < 10; i += 2) { dx += s[i]!; dy += s[i + 1]!; }
      this.curveAt(0);
      const along = Math.abs(dx) > Math.abs(dy);
      pen.curveTo(s[6]!, s[7]!, s[8]!, s[9]!, along ? s[10]! : x0 - pen.x - s[6]! - s[8]!, along ? y0 - pen.y - s[7]! - s[9]! : s[10]!);
    }
    s.length = 0;
  }
}
