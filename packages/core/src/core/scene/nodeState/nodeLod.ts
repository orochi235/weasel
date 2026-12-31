/** A rung's name: `'full'`, `'box'`, `'none'`, or one a painter's `ladder` declares. */
export type RungId = string;

/** What a view last drew each node as, so far as what it offers a pointer goes: a `LodState` is one. */
export interface DrawnRungs {
  /** The rung it drew `id` at, or undefined for a node it did not visit or that has one rung. */
  rungOf(id: string): RungId | undefined;
  /** Whether it drew `id` at a rung that skips its children. */
  skips(id: string): boolean;
  /** Moves whenever an answer may have. */
  generation?(): number;
}

/** One node's own level-of-detail thresholds, saved with it: each names a rung of its painter's
 *  ladder or a built-in, and the device-pixel size it is shown from. */
export type NodeLod = readonly { readonly as: RungId; readonly fromPx: number }[];
