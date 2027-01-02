/**
 * How a painter asks for part of a node's paint to land on top of the node's
 * children: a container's label, a frame's title, a badge. A scene walk draws
 * a node before its children, so anything else a container paints is covered
 * by them.
 */
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';

const OVER = new WeakSet<object>();

/**
 * `cmds` as one command a scene walk paints after the node's children. Return
 * it among a `drawOne`'s other commands. Outside a scene walk it is an
 * ordinary group, painted where it sits in the list.
 */
export function overChildren(cmds: DrawCommand[]): DrawCommand {
  const group: GroupDrawCommand = { kind: 'group', children: cmds };
  OVER.add(group);
  return group;
}

/** Whether `cmd` came from {@link overChildren}. */
export function isOverChildren(cmd: DrawCommand): boolean {
  return OVER.has(cmd);
}

/** The label the kit laid last, and where. A walk asks as soon as its node is painted, so one is enough, and a mark kept
 *  for each label of each frame would cost the collector more than drawing them. */
const lastLabel = { cmd: null as DrawCommand | null, node: null as object | null, pose: null as unknown };

/** `cmd`, known until the next one as the label the kit lays over `node` at `pose`. */
export function kitLabel(cmd: DrawCommand, node: object, pose: unknown): DrawCommand {
  lastLabel.cmd = cmd;
  lastLabel.node = node;
  lastLabel.pose = pose;
  return cmd;
}

/** `to`, what wrapping `from` for a node at `pose` made, known for the label `from` is when it was laid at that pose. */
export function carryKitLabel(from: readonly DrawCommand[], to: DrawCommand[], pose: unknown): DrawCommand[] {
  if (from.length === 1 && to.length === 1 && from[0] === lastLabel.cmd && lastLabel.pose === pose) lastLabel.cmd = to[0]!;
  return to;
}

/** Whether `over`, just painted, is the kit's own label for `node` at `pose` and nothing else, which a pick index boxes by
 *  itself. Forgets the label. */
export function takeKitLabel(over: readonly DrawCommand[], node: object, pose: unknown): boolean {
  const { cmd, node: labeled, pose: at } = lastLabel;
  lastLabel.cmd = lastLabel.node = null;
  lastLabel.pose = null;
  return over.length === 1 && over[0] === cmd && labeled === node && at === pose;
}

/** Partition only when a tree painter marked commands to paint over its children. */
export function splitMarkedChildren(cmds: DrawCommand[]): { under: DrawCommand[]; over: DrawCommand[] } | undefined {
  if (!cmds.some(isOverChildren)) return undefined;
  const under: DrawCommand[] = [];
  const over: DrawCommand[] = [];
  for (const cmd of cmds) {
    if (isOverChildren(cmd)) {
      for (const child of (cmd as GroupDrawCommand).children) over.push(child);
    } else under.push(cmd);
  }
  return { under, over };
}

/** `cmds` as what paints under the node's children and what paints over them.
 *  A list asking for nothing over comes back as `under` itself. */
export function splitOverChildren(cmds: DrawCommand[]): { under: DrawCommand[]; over: DrawCommand[] } {
  return splitMarkedChildren(cmds) ?? { under: cmds, over: [] };
}
