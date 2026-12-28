import { forEachSegment, pathCommandCoordCount, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';

type Direction = readonly [number, number];

interface Edge {
  command: number;
  first: Direction;
  last: Direction;
}

function continues([ax, ay]: Direction, [bx, by]: Direction): boolean {
  const cross = ax * by - ay * bx;
  return ax * bx + ay * by > 0
    && Math.abs(cross) <= 8 * Number.EPSILON * Math.hypot(ax, ay) * Math.hypot(bx, by);
}

/** The cap and corner ends that cannot rely on an adjoining offset edge for coverage. */
export function exposedOffsetEnds({ commands, coords }: PolygonPath): { starts: Set<number>; ends: Set<number> } {
  const starts = new Set<number>(), ends = new Set<number>();
  let first: Edge | undefined, prev: Edge | undefined;
  let sx = 0, sy = 0;
  const join = (left: Edge, right: Edge): void => {
    if (continues(left.last, right.first)) return;
    ends.add(left.command);
    starts.add(right.command);
  };
  const edge = (next: Edge): void => {
    if (prev) join(prev, next);
    else first = next;
    prev = next;
  };
  const finish = (closed: boolean): void => {
    if (first && prev) {
      if (closed) join(prev, first);
      else {
        starts.add(first.command);
        ends.add(prev.command);
      }
    }
    first = prev = undefined;
  };
  forEachSegment(commands, coords, (cmd, at, px, py, command, opens) => {
    if (opens || cmd === PATH_M) {
      finish(false);
      sx = cmd === PATH_M ? coords[at] : px;
      sy = cmd === PATH_M ? coords[at + 1] : py;
    }
    if (cmd === PATH_M) return;
    if (cmd === PATH_Z) {
      if (px !== sx || py !== sy) {
        const direction: Direction = [sx - px, sy - py];
        edge({ command, first: direction, last: direction });
      }
      finish(true);
      return;
    }
    const count = pathCommandCoordCount(cmd);
    if (count === undefined) return;
    const end = at + count - 2;
    const x = coords[end], y = coords[end + 1];
    let start = at;
    while (start <= end && coords[start] === px && coords[start + 1] === py) start += 2;
    if (start > end) return;
    let before = end - 2;
    while (before >= at && coords[before] === x && coords[before + 1] === y) before -= 2;
    edge({
      command,
      first: [coords[start] - px, coords[start + 1] - py],
      last: before < at ? [x - px, y - py] : [x - coords[before], y - coords[before + 1]],
    });
  }, { x: 0, y: 0 });
  finish(false);
  return { starts, ends };
}
