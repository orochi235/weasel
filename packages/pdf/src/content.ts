import { latin1Bytes } from './latin1';
import { num } from './num';

/** How finely the stream writes a coordinate: the current matrix's stretch, and the stretches `q` saved. */
interface Precision {
  readonly scale: number;
  readonly saved: readonly number[];
}

/** Decimals below `1`'s that keep `x`'s leading digit, for `0 < x < 1`; 0 for anything else. */
const below = (x: number) => (x > 0 && x < 1 ? -Math.floor(Math.log10(x)) : 0);

/**
 * The decimals for each entry of an affine `[a, b, c, d, e, f]` written where coordinates take
 * `decimals`: each axis keeps four decimals of its own stretch, both as many more as the sine of the
 * angle between them needs, so nearly parallel axes stay apart, and the offset takes `decimals`.
 */
export function affinePlaces(m: readonly number[], decimals = 4): number[] {
  const [a, b, c, d] = [m[0]!, m[1]!, m[2]!, m[3]!];
  const [ab, cd] = [Math.hypot(a, b), Math.hypot(c, d)];
  const sine = Math.abs(a * d - b * c) / (ab * cd);
  const angle = sine > 0 && sine < 1 ? Math.floor(-Math.log10(sine)) : 0;
  const [pa, pc] = [decimals + angle + below(ab), decimals + angle + below(cd)];
  return [pa, pa, pc, pc, decimals, decimals];
}

/** How far an affine `[a, b, c, d, e, f]` stretches the direction it stretches most: its linear part's largest singular value. */
const stretch = (m: readonly number[]) => {
  const [a, b, c, d] = [m[0]!, m[1]!, m[2]!, m[3]!];
  return (Math.hypot(a + d, c - b) + Math.hypot(a - d, b + c)) / 2;
};

const PAGE: Precision = { scale: 1, saved: [] };

/** Decimals that keep a coordinate within 1e-4 of a page unit at `scale` page units per unit. */
const decimalsAt = (scale: number) => 4 + Math.max(0, Math.ceil(Math.log10(scale)));

/**
 * A page's content stream, built one operator per line. Each number is written finely enough to land
 * within 1e-4 of a page unit through the matrices `cm` has set, and a matrix keeps four decimals of
 * each axis's own stretch, so a group scaled far down is not written as a singular one.
 */
export class ContentStream {
  private readonly lines: string[] = [];
  /** The precision after each line, for `rollback`. */
  private readonly after: Precision[] = [];
  private at: Precision = PAGE;

  /** Numbers are written with `num`; strings go in as given, so a name operand is `'/GS1'`. */
  op(operator: string, ...operands: (number | string)[]): this {
    const decimals = decimalsAt(this.at.scale);
    const matrix = (operator === 'cm' || operator === 'Tm') && operands.length === 6;
    const places = matrix ? affinePlaces(operands.map(Number), decimals) : operands.map(() => decimals);
    const args = operands.map((o, i) => (typeof o === 'number' ? num(o, places[i]) : o));
    this.lines.push(args.length ? `${args.join(' ')} ${operator}` : operator);
    this.at = this.next(operator, operands);
    this.after.push(this.at);
    return this;
  }

  /** The decimals a coordinate takes here, or in the frame `m` (an affine) maps into here. */
  places(m?: readonly number[]): number {
    const s = m ? stretch(m) : 1;
    return decimalsAt(Number.isFinite(s) && s > 0 ? this.at.scale * s : this.at.scale);
  }

  private next(operator: string, operands: readonly (number | string)[]): Precision {
    const { scale, saved } = this.at;
    if (operator === 'q') return { scale, saved: [...saved, scale] };
    if (operator === 'Q') return saved.length ? { scale: saved[saved.length - 1]!, saved: saved.slice(0, -1) } : this.at;
    if (operator !== 'cm') return this.at;
    const s = stretch(operands.map(Number));
    return Number.isFinite(s) && s > 0 ? { scale: scale * s, saved } : this.at;
  }

  /** Where the stream ends now, for `rollback`. */
  mark(): number {
    return this.lines.length;
  }

  /** Drops every operator written since `mark` answered `at`. */
  rollback(at: number): void {
    this.lines.length = at;
    this.after.length = at;
    this.at = at > 0 ? this.after[at - 1]! : PAGE;
  }

  bytes(): Uint8Array {
    return latin1Bytes(`${this.lines.join('\n')}\n`);
  }
}
