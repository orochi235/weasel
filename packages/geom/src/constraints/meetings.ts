import { project, scaleAlong, type ConstraintProjections } from './projection';

export type NamedAnchor = readonly [anchor: number, map: ConstraintProjections[number]];

interface Reading {
  root: number;
  scale: number;
  offset: number;
}

const sameScale = (a: number, b: number) =>
  Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));

class AxisMeetings {
  private readonly links = new Map<number, Reading>();
  private readonly sizes = new Map<number, number>();
  private readonly pins = new Map<number, number>();

  constructor(private readonly axis: number) {}

  private find(anchor: number): Reading {
    const link = this.links.get(anchor);
    if (!link) return { root: anchor, scale: 1, offset: 0 };
    const parent = this.find(link.root);
    const result = {
      root: parent.root,
      scale: link.scale * parent.scale,
      offset: link.scale * parent.offset + link.offset,
    };
    this.links.set(anchor, result);
    return result;
  }

  private read([anchor, map]: NamedAnchor): Reading {
    const { root, scale, offset } = this.find(anchor);
    const pin = this.pins.get(root);
    return {
      root,
      scale: pin === undefined ? scale * scaleAlong(map, this.axis) : 0,
      offset: project(map, this.axis, pin === undefined ? offset : scale * pin + offset),
    };
  }

  join(a: NamedAnchor, b: NamedAnchor): void {
    let left = this.read(a);
    let right = this.read(b);
    if (left.scale === 0 && right.scale === 0) return;
    const size = (r: Reading) => this.sizes.get(r.root) ?? 1;
    if (left.scale === 0 || (right.scale !== 0 && size(left) > size(right))) [left, right] = [right, left];
    const offset = (right.offset - left.offset) / left.scale;
    if (right.scale === 0) {
      this.pins.set(left.root, offset);
    } else if (left.root === right.root) {
      if (!sameScale(left.scale, right.scale)) {
        this.pins.set(left.root, (right.offset - left.offset) / (left.scale - right.scale));
      }
    } else {
      this.links.set(left.root, { root: right.root, scale: right.scale / left.scale, offset });
      this.sizes.set(right.root, size(left) + size(right));
    }
  }

  meets(a: NamedAnchor, b: NamedAnchor, tolerance: number): boolean {
    const left = this.read(a);
    const right = this.read(b);
    return (left.root === right.root || (left.scale === 0 && right.scale === 0))
      && sameScale(left.scale, right.scale)
      && Math.abs(left.offset - right.offset) <= tolerance;
  }
}

/** Coincidences equate affine readings independently along each axis. */
export function meetings(
  pairs: readonly (readonly [NamedAnchor, NamedAnchor])[], tolerance: number,
): (a: NamedAnchor, b: NamedAnchor) => boolean {
  const axes = [new AxisMeetings(0), new AxisMeetings(1)];
  for (const [a, b] of pairs) for (const axis of axes) axis.join(a, b);
  return (a, b) => axes.every((axis) => axis.meets(a, b, tolerance));
}
