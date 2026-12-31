/**
 * A node a consumer painter draws (`registerNodeShape`), written as the draw
 * commands that painter returns. The commands are in the pose's own frame,
 * which the canvas turns with the pose's rotation and `transform`, so they go
 * in a `<g>` carrying that frame.
 */
import {
  findNodeShape, inheritsPaint, type InheritedPaint, type NodeShapeEntry, type NodeShapes,
} from '@weasel-js/core';
import { INHERIT, type Paint, type Stroke } from '@weasel-js/paint';
import { mat3, poseFrameOf, type Path } from '@weasel-js/geom';
import { isOwnComposite, type DrawCommand, type GroupDrawCommand, type PathDrawCommand } from '@weasel-js/renderer';
import type { SvgKitInherited } from './kitInherits';
import { svgPaintFromKit, svgStrokeFromKit, type SvgKitPose } from './kitPaint';
import { groupUnder } from '../geometry/heldStill';
import { fadeFill, fadeStroke } from '../paint/fadePaint';
import { colorMatrixOf, constantColorOf, inConstantColor } from './constantColor';
import { imageLeavesOf, textLeafOf } from './commandLeaves';
import { VERTEX_COLORS } from '../write/coverage';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** Says `message` once for `key`. */
export type PainterWarn = (key: string, message: string) => void;

interface PaintedNode { kind: string; data: unknown; pose: SvgKitPose }

/**
 * `node` as its painter draws it, when that painter is not one of the kit's
 * own (`kit:`), which `svgLeafFromKit` writes from the data instead.
 * `undefined` for those and for a node no painter claims; `null` when the
 * painter draws nothing SVG can hold.
 */
export function painterLeafFromKit(
  node: PaintedNode, inherited: SvgKitInherited, warn: PainterWarn, shapes?: NodeShapes,
): SvgNode | null | undefined {
  const painter = findNodeShape(node as never, shapes);
  if (!painter || painter.id.startsWith('kit:')) return undefined;
  return svgFromPainter(painter as NodeShapeEntry, node, node.pose, inherited, warn);
}

/** What of `up`, its container's paint, `node` takes: each field it declares `'inherit'`, and `undefined` where it
 *  declares neither, as core's `inheritedPaintIn` answers. */
function inheritedBy(node: { data?: unknown }, up: SvgKitInherited): InheritedPaint | undefined {
  if (!inheritsPaint(node)) return undefined;
  const { fill, stroke } = node.data as { fill?: unknown; stroke?: unknown };
  return { fill: fill === INHERIT ? up.fill : null, stroke: stroke === INHERIT ? up.stroke : null } as InheritedPaint;
}

/** What `painter` draws for `node` at `pose`, as `SvgNode`s; `null` for nothing SVG can hold. A node that
 *  derives its path is handed it as `derivedPath`, in the frame the painter's commands are drawn in. */
export function svgFromPainter(
  painter: NodeShapeEntry, node: unknown, pose: SvgKitPose, inherited: SvgKitInherited, warn: PainterWarn,
  derived?: { derivedPath: Path | null },
): SvgNode | null {
  const taken = inheritedBy(node as { data?: unknown }, inherited);
  const cmds = painter.paint(node as never, pose, { ...(taken ? { inherited: taken } : {}), ...derived });
  const frame = poseFrameOf(pose);
  const children = lowerCommands(cmds, 1, pose, painter.id, warn);
  if (children.length === 0) return null;
  if (frame) return groupUnder(frame, children, (m) => warn(`gradient:${m}`, m));
  return children.length === 1 ? children[0]! : { kind: 'group', children };
}

/** `cmds` as `SvgNode`s in the frame they were emitted in, each draw faded by `alpha`, which is what the groups
 *  around them that do not isolate fade it by. A `'screen'` paint is the document's: a document has no screen for
 *  it, and it reads as at an unmoved view. */
function lowerCommands(
  cmds: readonly DrawCommand[], alpha: number, pose: SvgKitPose, painter: string, warn: PainterWarn,
): SvgNode[] {
  const out: SvgNode[] = [];
  for (const cmd of cmds) {
    if (cmd.kind === 'path') out.push(lowerPath(cmd, alpha, pose, painter, warn));
    else if (cmd.kind === 'group') {
      const g = lowerGroup(cmd, alpha, pose, painter, warn);
      if (g) out.push(g);
    } else if (cmd.kind === 'text' || cmd.kind === 'text-layer') {
      for (const text of cmd.kind === 'text' ? [cmd] : cmd.texts) {
        const leaf = textLeafOf(text, alpha);
        if (leaf) out.push(leaf);
      }
    } else if (cmd.kind === 'image' || cmd.kind === 'sprites') {
      for (const leaf of imageLeavesOf(cmd, alpha)) out.push(leaf);
    } else {
      warn(`command:${cmd.kind}`, `a ${cmd.kind} draw command from painter ${painter} has no SVG lowering and is left out`);
    }
  }
  return out;
}

/** Says, once, that `drawn`'s per-anchor vertex colors are not written, when it has any. */
export function sayVertexColors(
  warn: PainterWarn, drawn: { vertexColors?: unknown; stroke?: unknown } | null | undefined, from = '',
): void {
  if (!drawn?.vertexColors && !(drawn?.stroke as { vertexColors?: unknown } | null | undefined)?.vertexColors) return;
  warn('vertexColors', from === '' ? VERTEX_COLORS : `per-anchor vertex colors${from} are not written; the path takes its fill and stroke paint`);
}

function lowerPath(cmd: PathDrawCommand, alpha: number, pose: SvgKitPose, painter: string, warn: PainterWarn): SvgPathNode {
  sayVertexColors(warn, cmd, ` from painter ${painter}`);
  const fill = cmd.fill?.paint && fadeFill(cmd.fill.paint as Paint, alpha);
  const node: SvgPathNode = { kind: 'path', path: cmd.path, fill: svgPaintFromKit(fill ?? null, pose) };
  const stroke = svgStrokeFromKit(cmd.stroke && fadeStroke(cmd.stroke as Stroke, alpha), pose);
  if (stroke) node.stroke = stroke;
  return node;
}

/** Whether the renderer draws `cmd`'s children into a buffer of their own and
 *  applies its `alpha` once to the result, as SVG's group `opacity` does. */
const isolates = (cmd: GroupDrawCommand): boolean =>
  cmd.isolate === true || (cmd.effects?.length ?? 0) > 0 || isOwnComposite(cmd.composite);

function lowerGroup(cmd: GroupDrawCommand, above: number, pose: SvgKitPose, painter: string, warn: PainterWarn): SvgGroupNode | null {
  if (cmd.effects?.length) warn('effects', `group effects from painter ${painter} are not written; its children are, unfiltered`);
  const colorMatrix = colorMatrixOf(cmd);
  const constant = constantColorOf(colorMatrix);
  const recolored = constant && inConstantColor(cmd.children, constant.color);
  if (colorMatrix && !recolored) warn('colorMatrix', `a group color matrix from painter ${painter} is not written`);
  if (isOwnComposite(cmd.composite)) {
    warn('composite', `a group composite operator from painter ${painter} is not written; its children draw source-over`);
  }
  const transform = cmd.transform ? mat3.toAffine(cmd.transform) : null;
  const alpha = above * (cmd.alpha ?? 1) * (recolored ? constant.alpha : 1);
  const isolated = isolates(cmd);
  const children = lowerCommands(recolored || cmd.children, isolated ? 1 : alpha, pose, painter, warn);
  if (children.length === 0) return null;
  return {
    ...(transform ? groupUnder(transform, children, (m) => warn(`gradient:${m}`, m)) : { kind: 'group' as const, children }),
    ...(isolated && alpha !== 1 ? { opacity: alpha } : {}),
    ...(cmd.clip ? { clip: cmd.clip } : {}),
  };
}

const saidOnConsole = new Set<string>();

/** A {@link PainterWarn} saying each key once per call to `onWarn`, or, without
 *  one, once ever with `console.warn`. */
export function warnOncePerCall(onWarn: ((message: string) => void) | undefined): PainterWarn {
  const said = new Set<string>();
  return (key, message) => {
    if (onWarn) {
      if (!said.has(key)) onWarn(message);
      said.add(key);
    } else if (!saidOnConsole.has(key)) {
      saidOnConsole.add(key);
      console.warn(`@weasel-js/svg: ${message}`);
    }
  };
}
