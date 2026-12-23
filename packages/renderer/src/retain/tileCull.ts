import { mat3, type GlMat3, type Rect } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '../DrawCommand';
import { isOwnComposite } from '../effects/compositeOp';
import { contentBox, type DeviceBox } from './contentBounds';
import type { ProgramLookup } from '../paintedBounds';
import type { DeviceScale } from '../deviceScale';

/** The device boxes of a list of commands, and of the children of each group
 *  among them that a tile may draw only part of. */
export interface BoxTree {
  cmds: readonly DrawCommand[];
  boxes: DeviceBox[];
  inner: (BoxTree | null)[];
}

/** A group drawn whole or not at all: its effects or isolation read
 *  everything in it, and its own composite changes the destination even
 *  where it drew nothing. */
function whole(cmd: GroupDrawCommand): boolean {
  return (cmd.effects !== undefined && cmd.effects.length > 0) || cmd.isolate === true || isOwnComposite(cmd.composite);
}

/** `cmds` drawn under `transform`, boxed in device pixels at `scale`, every
 *  leaf once. A group's clip is left out of its box, which can only keep more. */
export function boxTree(cmds: readonly DrawCommand[], transform: GlMat3, scale: DeviceScale, lookup?: ProgramLookup): BoxTree {
  const boxes: DeviceBox[] = [];
  const inner: (BoxTree | null)[] = [];
  for (const cmd of cmds) {
    if (cmd.kind !== 'group' || whole(cmd)) {
      boxes.push(contentBox([cmd], transform, [], scale, lookup));
      inner.push(null);
      continue;
    }
    const sub = boxTree(cmd.children, cmd.transform ? mat3.multiply(transform, cmd.transform) : transform, scale, lookup);
    let box: DeviceBox = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const b of sub.boxes) {
      box = { x0: Math.min(box.x0, b.x0), y0: Math.min(box.y0, b.y0), x1: Math.max(box.x1, b.x1), y1: Math.max(box.y1, b.y1) };
    }
    boxes.push(box);
    inner.push(sub);
  }
  return { cmds, boxes, inner };
}

/** `tree`'s commands without those whose box misses `tile`, at any depth; a
 *  group left with no children goes too. `tree.cmds` itself when none goes. */
export function cullToTile(tree: BoxTree, tile: Rect): readonly DrawCommand[] {
  const { cmds, boxes, inner } = tree;
  let out: DrawCommand[] | null = null;
  for (let i = 0; i < cmds.length; i++) {
    let cmd = cmds[i];
    const sub = inner[i];
    let keep = boxMeets(boxes[i], tile);
    if (keep && sub) {
      const children = cullToTile(sub, tile);
      if (children.length === 0) keep = false;
      else if (children !== sub.cmds) cmd = culledCopy(cmd as GroupDrawCommand, children);
    }
    if (keep && cmd === cmds[i]) {
      out?.push(cmd);
      continue;
    }
    out ??= cmds.slice(0, i);
    if (keep) out.push(cmd);
  }
  return out ?? cmds;
}

/** The copies of each group culled so far, by the group: a redraw keeping the same children gets the same copy
 *  and children array, which caches downstream key on. */
const copies = new WeakMap<GroupDrawCommand, GroupDrawCommand[]>();
/** Copies kept per group, past the distinct tiles one surface cuts it into. */
const MAX_COPIES = 64;

function culledCopy(group: GroupDrawCommand, children: readonly DrawCommand[]): GroupDrawCommand {
  let made = copies.get(group);
  if (!made) {
    made = [];
    copies.set(group, made);
  }
  const keys = Object.keys(group) as Array<keyof GroupDrawCommand>;
  for (const copy of made) {
    if (Object.keys(copy).length === keys.length && keys.every((key) => key === 'children' || Object.is(copy[key], group[key]))
      && sameItems(copy.children, children)) return copy;
  }
  const copy = { ...group, children: children as DrawCommand[] };
  if (made.push(copy) > MAX_COPIES) made.shift();
  return copy;
}

function sameItems(a: readonly DrawCommand[], b: readonly DrawCommand[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function boxMeets(box: DeviceBox, rect: Rect): boolean {
  return box.x0 < rect.x + rect.width && box.x1 > rect.x && box.y0 < rect.y + rect.height && box.y1 > rect.y;
}
