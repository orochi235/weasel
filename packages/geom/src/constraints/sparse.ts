/**
 * The damped normal equations of a constraint solve, `(J M Jᵀ + λI) y = b`,
 * kept sparse. Each row of `J` reads a handful of coordinates, so two rows
 * meet in the normal matrix only when they share one. The rows are put in
 * reverse Cuthill-McKee order, which packs those meetings near the diagonal,
 * and the matrix is factored by Cholesky inside that envelope: a chain of
 * constraints along a path costs time linear in its length, where the dense
 * solve cost its cube.
 */

import { solveBorder } from './normalBorder';

interface Reader { row: number; slot: number }
const HUB_DEGREE = 32;

/** A row's position in `order` for each row, and the rows in that order. */
function reverseCuthillMcKee(neighbors: readonly number[][]): { order: Int32Array; rank: Int32Array } {
  const m = neighbors.length;
  const order = new Int32Array(m);
  const rank = new Int32Array(m).fill(-1);
  const byDegree = [...neighbors.keys()].sort((a, b) => neighbors[a].length - neighbors[b].length);
  let n = 0;
  for (const start of byDegree) {
    if (rank[start] >= 0) continue;
    rank[start] = n;
    order[n++] = start;
    for (let head = n - 1; head < n; head++) {
      const next = neighbors[order[head]].filter((q) => rank[q] < 0)
        .sort((a, b) => neighbors[a].length - neighbors[b].length);
      for (const q of next) {
        rank[q] = n;
        order[n++] = q;
      }
    }
  }
  order.reverse();
  order.forEach((row, i) => { rank[row] = i; });
  return { order, rank };
}

export class NormalSystem {
  private readonly cols: Int32Array[];
  private readonly vals: Float64Array[];
  private readonly mobility: Float64Array;
  private readonly hubs?: Map<number, Reader[]>;
  private lastBorder: { y: Float64Array; products: ReadonlyMap<number, number> } | undefined;
  private readonly rank: Int32Array;
  /** For each row in envelope order, the first column its envelope holds, and where its entries start. */
  private readonly first: Int32Array;
  private readonly offset: Int32Array;
  private readonly env: Float64Array;
  /**
   * Each product one coordinate makes between two rows' entries:
   * envelope position, the two rows, their slots, and the coordinate.
   */
  private readonly pairs: { pos: Int32Array; p: Int32Array; sp: Int32Array; q: Int32Array; sq: Int32Array; v: Int32Array };

  /**
   * `rowCols[p]` lists the coordinates row `p` may read; one whose `mobility`
   * is 0 here is dropped. `mobility` is read again at every solve, so a
   * coordinate may be stilled for a step by zeroing it.
   */
  constructor(rowCols: readonly Int32Array[], mobility: Float64Array, hubDegree = HUB_DEGREE) {
    this.mobility = mobility;
    this.cols = rowCols.map((c) => Int32Array.from(new Set(c)).filter((v) => mobility[v] > 0));
    this.vals = this.cols.map((c) => new Float64Array(c.length));
    const m = this.cols.length;
    const readers = new Map<number, Reader[]>();
    this.cols.forEach((c, row) => c.forEach((v, slot) => {
      let list = readers.get(v);
      if (!list) readers.set(v, (list = []));
      list.push({ row, slot });
    }));
    const linked = Array.from({ length: m }, () => new Set<number>());
    for (const [coordinate, list] of readers) {
      if (list.length > hubDegree) {
        (this.hubs ??= new Map()).set(coordinate, list);
        readers.delete(coordinate);
        continue;
      }
      for (const a of list) for (const b of list) if (a.row !== b.row) linked[a.row].add(b.row);
    }
    const { rank } = reverseCuthillMcKee(linked.map((s) => [...s]));
    this.rank = rank;
    this.first = new Int32Array(m);
    for (let p = 0; p < m; p++) {
      let f = rank[p];
      for (const q of linked[p]) f = Math.min(f, rank[q]);
      this.first[rank[p]] = f;
    }
    this.offset = new Int32Array(m + 1);
    for (let i = 0; i < m; i++) this.offset[i + 1] = this.offset[i] + i - this.first[i] + 1;
    this.env = new Float64Array(this.offset[m]);

    const pos: number[] = [];
    const ps: number[] = [];
    const sps: number[] = [];
    const qs: number[] = [];
    const sqs: number[] = [];
    const vs: number[] = [];
    for (const [v, list] of readers) {
      for (const a of list) {
        for (const b of list) {
          const i = rank[a.row];
          const j = rank[b.row];
          if (j > i) continue;
          pos.push(this.at(i, j));
          ps.push(a.row);
          sps.push(a.slot);
          qs.push(b.row);
          sqs.push(b.slot);
          vs.push(v);
        }
      }
    }
    this.pairs = {
      pos: Int32Array.from(pos), p: Int32Array.from(ps), sp: Int32Array.from(sps),
      q: Int32Array.from(qs), sq: Int32Array.from(sqs), v: Int32Array.from(vs),
    };
  }

  /** Rows. */
  get m(): number {
    return this.cols.length;
  }

  private at(i: number, j: number): number {
    return this.offset[i] + j - this.first[i];
  }

  /** Zero every entry of `J`. */
  clear(): void {
    this.lastBorder = undefined;
    for (const v of this.vals) v.fill(0);
  }

  /** Add `d` to `J[row][v]`; nothing when the row cannot move `v`. */
  add(row: number, v: number, d: number): void {
    const c = this.cols[row];
    for (let k = 0; k < c.length; k++) {
      if (c[k] === v) {
        this.vals[row][k] += d;
        if (this.lastBorder) this.lastBorder = undefined;
        return;
      }
    }
  }

  /** `y` for `(J M Jᵀ + λI) y = b`, or null when the matrix will not factor. */
  solve(b: Float64Array, lambda: number): Float64Array | null {
    if (!this.factor(lambda)) return this.hubs ? this.solveInEnvelope(b, lambda) : null;
    const z = new Float64Array(this.m);
    for (let p = 0; p < this.m; p++) z[this.rank[p]] = b[p];
    this.forward(z);
    const active = this.hubs && this.whitenedHubs(this.hubs);
    const border = active?.length ? solveBorder(active.map(({ column }) => column), z) : null;
    if (active?.length && !border) return this.solveInEnvelope(b, lambda);
    this.backward(z);
    const y = new Float64Array(this.m);
    for (let p = 0; p < this.m; p++) y[p] = z[this.rank[p]];
    if (border && active) {
      const products = new Map(active.map(({ v, scale }, i) => [v, border[i] / scale]));
      this.lastBorder = { y, products };
      if (!this.checkSolution(y, b, lambda)) return this.solveInEnvelope(b, lambda);
    }
    return y;
  }

  private factor(lambda: number): boolean {
    const { env, first, offset, pairs, vals, mobility } = this;
    const m = this.m;
    env.fill(0);
    for (let k = 0; k < pairs.pos.length; k++) {
      env[pairs.pos[k]] += vals[pairs.p[k]][pairs.sp[k]] * mobility[pairs.v[k]] * vals[pairs.q[k]][pairs.sq[k]];
    }
    for (let i = 0; i < m; i++) env[offset[i + 1] - 1] += lambda;
    // Cholesky in place, L sharing A's envelope.
    for (let i = 0; i < m; i++) {
      const fi = first[i];
      for (let j = fi; j <= i; j++) {
        const fj = first[j];
        let s = env[offset[i] + j - fi];
        for (let k = Math.max(fi, fj); k < j; k++) s -= env[offset[i] + k - fi] * env[offset[j] + k - fj];
        if (j < i) env[offset[i] + j - fi] = s / env[offset[j + 1] - 1];
        else if (s > 0) env[offset[i + 1] - 1] = Math.sqrt(s);
        else return false;
      }
    }
    return true;
  }

  private forward(z: Float64Array): void {
    const { env, first, offset, m } = this;
    for (let i = 0; i < m; i++) {
      let s = z[i];
      for (let k = first[i]; k < i; k++) s -= env[offset[i] + k - first[i]] * z[k];
      z[i] = s / env[offset[i + 1] - 1];
    }
  }

  private backward(z: Float64Array): void {
    const { env, first, offset, m } = this;
    for (let i = m - 1; i >= 0; i--) {
      z[i] /= env[offset[i + 1] - 1];
      for (let k = first[i]; k < i; k++) z[k] -= env[offset[i] + k - first[i]] * z[i];
    }
  }

  private whitenedHubs(hubs: ReadonlyMap<number, Reader[]>) {
    const active: { v: number; scale: number; column: Float64Array }[] = [];
    for (const [v, readers] of hubs) {
      const scale = Math.sqrt(this.mobility[v]);
      if (scale === 0) continue;
      const column = new Float64Array(this.m);
      for (const { row, slot } of readers) column[this.rank[row]] = this.vals[row][slot] * scale;
      this.forward(column);
      active.push({ v, scale, column });
    }
    return active;
  }

  private checkSolution(y: Float64Array, b: Float64Array, lambda: number): boolean {
    const step = this.step(y);
    let worst = 0, largest = 0;
    for (let i = 0; i < this.m; i++) {
      let reading = lambda * y[i];
      let scale = Math.abs(reading) + Math.abs(b[i]);
      const cols = this.cols[i];
      for (let k = 0; k < cols.length; k++) {
        const d = this.vals[i][k] * step[cols[k]];
        reading -= d;
        scale += Math.abs(d);
      }
      worst = Math.max(worst, Math.abs(reading - b[i]));
      largest = Math.max(largest, scale);
    }
    return worst <= 1e-8 * largest;
  }

  private solveInEnvelope(b: Float64Array, lambda: number): Float64Array | null {
    const fallback = new NormalSystem(this.cols, this.mobility, Infinity);
    this.cols.forEach((cols, row) => cols.forEach((v, slot) => fallback.add(row, v, this.vals[row][slot])));
    return fallback.solve(b, lambda);
  }

  /** The step `-M Jᵀ y` over every coordinate the mobility names. */
  step(y: Float64Array): Float64Array {
    const delta = new Float64Array(this.mobility.length);
    this.cols.forEach((c, p) => c.forEach((v, k) => {
      delta[v] -= this.mobility[v] * this.vals[p][k] * y[p];
    }));
    const products = this.lastBorder?.y === y ? this.lastBorder.products : undefined;
    if (products) for (const [v, product] of products) delta[v] = -this.mobility[v] * product;
    return delta;
  }
}
