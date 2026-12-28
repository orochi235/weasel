/** Storage and topology for `createBvh`: flat typed arrays for nodes and
 *  items, the top-down build, and the leaf split an insert triggers. */

export const LEAF_SIZE = 4;

/** Node and item storage. A node with `left[n] === -1` is a leaf holding
 *  `leafCount[n]` item indices at `leafItems[n * LEAF_SIZE]`; `count[n]` is
 *  the number of items under `n`. */
export class BvhTree<K> {
  readonly dim: number;
  root = -1;
  nodeBox: Float64Array;
  left: Int32Array;
  right: Int32Array;
  parent: Int32Array;
  leafCount: Int32Array;
  leafItems: Int32Array;
  count: Int32Array;
  private nodeCap = 0;
  private nodeTop = 0;
  private freeNodes: number[] = [];

  itemBox: Float64Array;
  /** Twice each item's box center, `[item * dim + axis]`: what a build splits on. */
  itemCentroid2: Float64Array;
  itemLeaf: Int32Array;
  keys: (K | undefined)[] = [];
  private itemCap = 0;
  private itemTop = 0;
  private freeItems: number[] = [];

  constructor(dim: number) {
    this.dim = dim;
    this.nodeBox = new Float64Array(0);
    this.left = this.right = this.parent = this.leafCount = this.leafItems = this.count = new Int32Array(0);
    this.itemBox = new Float64Array(0);
    this.itemCentroid2 = new Float64Array(0);
    this.itemLeaf = new Int32Array(0);
    this.growNodes(16);
    this.growItems(16);
  }

  private growNodes(cap: number): void {
    const s = 2 * this.dim;
    this.nodeBox = grow(this.nodeBox, cap * s);
    this.left = grow(this.left, cap);
    this.right = grow(this.right, cap);
    this.parent = grow(this.parent, cap);
    this.leafCount = grow(this.leafCount, cap);
    this.leafItems = grow(this.leafItems, cap * LEAF_SIZE);
    this.count = grow(this.count, cap);
    this.nodeCap = cap;
  }

  private growItems(cap: number): void {
    this.itemBox = grow(this.itemBox, cap * 2 * this.dim);
    this.itemCentroid2 = grow(this.itemCentroid2, cap * this.dim);
    this.itemLeaf = grow(this.itemLeaf, cap);
    this.itemCap = cap;
  }

  allocNode(parent: number): number {
    let n = this.freeNodes.pop();
    if (n === undefined) {
      if (this.nodeTop === this.nodeCap) this.growNodes(this.nodeCap * 2);
      n = this.nodeTop++;
    }
    this.left[n] = -1;
    this.right[n] = -1;
    this.parent[n] = parent;
    this.leafCount[n] = 0;
    return n;
  }

  freeNode(n: number): void {
    this.freeNodes.push(n);
  }

  allocItem(key: K, box: ArrayLike<number>): number {
    let i = this.freeItems.pop();
    if (i === undefined) {
      if (this.itemTop === this.itemCap) this.growItems(this.itemCap * 2);
      i = this.itemTop++;
    }
    this.keys[i] = key;
    this.writeItemBox(i, box);
    return i;
  }

  freeItem(i: number): void {
    this.keys[i] = undefined;
    this.itemLeaf[i] = -1;
    this.freeItems.push(i);
  }

  writeItemBox(i: number, box: ArrayLike<number>): void {
    const d = this.dim;
    const s = 2 * d;
    for (let j = 0; j < s; j++) this.itemBox[i * s + j] = box[j];
    for (let a = 0; a < d; a++) this.itemCentroid2[i * d + a] = box[a] + box[d + a];
  }

  /** Recompute `n`'s box and count from its children or items. */
  computeBox(n: number): void {
    const d = this.dim;
    const s = 2 * d;
    const nb = this.nodeBox;
    const o = n * s;
    for (let j = 0; j < d; j++) { nb[o + j] = Infinity; nb[o + d + j] = -Infinity; }
    if (this.left[n] !== -1) {
      unionInto(nb, o, nb, this.left[n] * s, d);
      unionInto(nb, o, nb, this.right[n] * s, d);
      this.count[n] = this.count[this.left[n]] + this.count[this.right[n]];
      return;
    }
    this.count[n] = this.leafCount[n];
    const base = n * LEAF_SIZE;
    for (let k = 0; k < this.leafCount[n]; k++) unionInto(nb, o, this.itemBox, this.leafItems[base + k] * s, d);
  }

  refitUp(n: number): void {
    for (; n !== -1; n = this.parent[n]) this.computeBox(n);
  }

  /** Pack live items before the rebuild triggered by a shrinking population. */
  compact(size: number, move: (key: K, index: number) => void): void {
    const cap = Math.max(16, size * 2);
    const keys: (K | undefined)[] = [];
    const stride = 2 * this.dim;
    let to = 0;
    for (let from = 0; from < this.itemTop; from++) {
      if (this.itemLeaf[from] === -1) continue;
      const key = this.keys[from] as K;
      keys.push(key);
      move(key, to);
      this.itemBox.copyWithin(to * stride, from * stride, (from + 1) * stride);
      this.itemCentroid2.copyWithin(to * this.dim, from * this.dim, (from + 1) * this.dim);
      this.itemLeaf[to++] = 0;
    }
    this.keys = keys;
    this.itemTop = to;
    this.freeItems = [];
    if (this.itemCap > cap) this.growItems(cap);
    if (this.nodeCap > cap) this.growNodes(cap);
  }

  /** Discard the topology and rebuild it top-down over every live item. */
  build(): void {
    this.freeNodes = [];
    this.nodeTop = 0;
    this.root = -1;
    const live: number[] = [];
    for (let i = 0; i < this.itemTop; i++) if (this.itemLeaf[i] !== -1) live.push(i);
    if (live.length === 0) return;
    if (this.nodeCap < 2 * live.length) this.growNodes(2 * live.length);
    const idx = Int32Array.from(live);
    this.root = this.buildRange(idx, 0, idx.length, -1);
  }

  /** Rebuild the subtree under `n` balanced, in its place. */
  rebuildSubtree(n: number): void {
    const p = this.parent[n];
    const wasLeft = p !== -1 && this.left[p] === n;
    const items = new Int32Array(this.count[n]);
    const nodes = [n];
    let m = 0;
    while (nodes.length > 0) {
      const c = nodes.pop()!;
      if (this.left[c] !== -1) nodes.push(this.left[c], this.right[c]);
      else for (let k = 0; k < this.leafCount[c]; k++) items[m++] = this.leafItems[c * LEAF_SIZE + k];
      this.freeNode(c);
    }
    const r = this.buildRange(items, 0, m, p);
    if (p === -1) this.root = r;
    else if (wasLeft) this.left[p] = r;
    else this.right[p] = r;
  }

  /** `key` is scratch the length of `idx`, for `select`. */
  private buildRange(idx: Int32Array, lo: number, hi: number, parent: number, key = new Float64Array(idx.length)): number {
    const n = this.allocNode(parent);
    if (hi - lo <= LEAF_SIZE) {
      for (let k = lo; k < hi; k++) this.placeInLeaf(n, idx[k]);
    } else {
      const mid = (lo + hi) >> 1;
      this.select(idx, key, lo, hi, mid, this.longestCentroidAxis(idx, lo, hi));
      const l = this.buildRange(idx, lo, mid, n, key);
      const r = this.buildRange(idx, mid, hi, n, key);
      this.left[n] = l;
      this.right[n] = r;
    }
    this.computeBox(n);
    return n;
  }

  placeInLeaf(n: number, item: number): void {
    this.leafItems[n * LEAF_SIZE + this.leafCount[n]++] = item;
    this.itemLeaf[item] = n;
  }

  /** Turn a full leaf into an internal node over two leaves, the full set
   *  plus `extra` split at the median of their longest centroid axis. */
  splitLeaf(n: number, extra: number): void {
    const base = n * LEAF_SIZE;
    const idx = new Int32Array(LEAF_SIZE + 1);
    for (let k = 0; k < LEAF_SIZE; k++) idx[k] = this.leafItems[base + k];
    idx[LEAF_SIZE] = extra;
    const mid = idx.length >> 1;
    this.select(idx, new Float64Array(idx.length), 0, idx.length, mid, this.longestCentroidAxis(idx, 0, idx.length));
    this.leafCount[n] = 0;
    const l = this.allocNode(n);
    const r = this.allocNode(n);
    for (let k = 0; k < mid; k++) this.placeInLeaf(l, idx[k]);
    for (let k = mid; k < idx.length; k++) this.placeInLeaf(r, idx[k]);
    this.left[n] = l;
    this.right[n] = r;
    this.computeBox(l);
    this.computeBox(r);
  }

  private longestCentroidAxis(idx: Int32Array, lo: number, hi: number): number {
    const d = this.dim;
    const cent = this.itemCentroid2;
    let best = 0;
    let bestExt = -1;
    for (let a = 0; a < this.dim; a++) {
      let mn = Infinity;
      let mx = -Infinity;
      for (let k = lo; k < hi; k++) {
        const c = cent[idx[k] * d + a];
        if (c < mn) mn = c;
        if (c > mx) mx = c;
      }
      if (mx - mn > bestExt) { bestExt = mx - mn; best = a; }
    }
    return best;
  }

  /** Quickselect: reorder `idx[lo, hi)` so `idx[k]` holds the item whose
   *  centroid on `axis` ranks k, with smaller ones before it. The centroids
   *  are copied into `key` beside `idx` and swapped with it, so the scans read
   *  memory in order. */
  private select(idx: Int32Array, key: Float64Array, lo: number, hi: number, k: number, axis: number): void {
    const d = this.dim;
    const cent = this.itemCentroid2;
    for (let m = lo; m < hi; m++) key[m] = cent[idx[m] * d + axis];
    let a = lo;
    let b = hi - 1;
    while (a < b) {
      const pivot = key[(a + b) >> 1];
      let i = a;
      let j = b;
      while (i <= j) {
        while (key[i] < pivot) i++;
        while (key[j] > pivot) j--;
        if (i <= j) {
          const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
          const u = key[i]; key[i] = key[j]; key[j] = u;
          i++;
          j--;
        }
      }
      if (k <= j) b = j;
      else if (k >= i) a = i;
      else return;
    }
  }
}

function grow<T extends Float64Array | Int32Array>(arr: T, len: number): T {
  const next = new (arr.constructor as new (n: number) => T)(len);
  next.set(arr.subarray(0, len));
  return next;
}

/** Grow the box at `dst[o]` to cover the box at `src[so]`. */
export function unionInto(dst: Float64Array, o: number, src: ArrayLike<number>, so: number, d: number): void {
  for (let j = 0; j < d; j++) {
    if (src[so + j] < dst[o + j]) dst[o + j] = src[so + j];
    if (src[so + d + j] > dst[o + d + j]) dst[o + d + j] = src[so + d + j];
  }
}
