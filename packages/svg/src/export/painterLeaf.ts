/**
 * A node a consumer painter draws (`registerNodeShape`), written as the draw
 * commands that painter returns. The commands are in the pose's own frame,
 * which the canvas turns with the pose's rotation and `transform`, so they go
 * in a `<g>` carrying that frame.
 */
import {
  findNodeShape,
  poseFrameOf,
  type DrawCommand,
  type GroupDrawCommand,
  type InheritedPaint,
  type NodeShapeEntry,
  type NodeShapes,
  type Paint,
  type Path,
  type PathDrawCommand,
  type Stroke,
} from '@weasel-js/core';
import { identity, invert, mat3, multiply, type Affine } from '@weasel-js/geom';
import type { SvgKitInherited } from './kitInherits';
import { svgPaintFromKit, svgStrokeFromKit, type SvgKitPose } from './kitPaint';
import { documentPaintThrough, inDocumentSpace } from '../geometry/paintThroughMatrix';
import { fadeFill, fadeStroke } from '../paint/fadePaint';
import { constantColorOf, inConstantColor } from './constantColor';
import { imageLeavesOf, textLeafOf } from './commandLeaves';
import { VERTEX_COLORS } from '../write/coverage';
import type { SvgGroupNode, SvgNode, SvgPaint, SvgPathNode } from '../types';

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

/** What `painter` draws for `node` at `pose`, as `SvgNode`s; `null` for nothing SVG can hold. A node that
 *  derives its path is handed it as `derivedPath`, in the frame the painter's commands are drawn in. */
export function svgFromPainter(
  painter: NodeShapeEntry, node: unknown, pose: SvgKitPose, inherited: SvgKitInherited, warn: PainterWarn,
  derived?: { derivedPath: Path | null },
): SvgNode | null {
  const cmds = painter.paint(node as never, pose, { inherited: inherited as InheritedPaint, ...derived });
  const frame = poseFrameOf(pose);
  const children = lowerCommands(cmds, { toDoc: frame ?? identity(), alpha: 1 }, pose, painter.id, warn);
  if (children.length === 0) return null;
  if (frame) return { kind: 'group', transform: frame, children };
  return children.length === 1 ? children[0]! : { kind: 'group', children };
}

/** Where a command list is drawn: `toDoc` takes its frame to the document's,
 *  where a `'world'` paint already is, and `alpha` is what the groups around
 *  it that do not isolate fade each of its draws by. */
interface Frame { toDoc: Affine; alpha: number }

/** `cmds` as `SvgNode`s in the frame they were emitted in. */
function lowerCommands(
  cmds: readonly DrawCommand[], frame: Frame, pose: SvgKitPose, painter: string, warn: PainterWarn,
): SvgNode[] {
  const out: SvgNode[] = [];
  for (const cmd of cmds) {
    if (cmd.kind === 'path') out.push(lowerPath(cmd, frame, pose, painter, warn));
    else if (cmd.kind === 'group') {
      const g = lowerGroup(cmd, frame, pose, painter, warn);
      if (g) out.push(g);
    } else if (cmd.kind === 'text' || cmd.kind === 'text-layer') {
      for (const text of cmd.kind === 'text' ? [cmd] : cmd.texts) {
        const leaf = textLeafOf(text, frame.alpha, intoFrame(frame.toDoc, warn));
        if (leaf) out.push(leaf);
      }
    } else if (cmd.kind === 'image' || cmd.kind === 'sprites') {
      for (const leaf of imageLeavesOf(cmd, frame.alpha)) out.push(leaf);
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

function lowerPath(cmd: PathDrawCommand, { toDoc, alpha }: Frame, pose: SvgKitPose, painter: string, warn: PainterWarn): SvgPathNode {
  sayVertexColors(warn, cmd, ` from painter ${painter}`);
  const fill = cmd.fill?.paint && fadeFill(cmd.fill.paint as Paint, alpha);
  const node: SvgPathNode = { kind: 'path', path: cmd.path, fill: paintIn(fill, toDoc, pose, warn) };
  const raw = cmd.stroke && fadeStroke(cmd.stroke as Stroke, alpha);
  const stroke = svgStrokeFromKit(raw, pose);
  if (stroke) node.stroke = { ...stroke, paint: paintIn(raw!.paint as Paint | undefined, toDoc, pose, warn) };
  return node;
}

/** Whether the renderer draws `cmd`'s children into a buffer of their own and
 *  applies its `alpha` once to the result, as SVG's group `opacity` does. */
const isolates = (cmd: GroupDrawCommand): boolean =>
  cmd.isolate === true || (cmd.effects?.length ?? 0) > 0 || (cmd.composite !== undefined && cmd.composite !== 'source-over');

function lowerGroup(cmd: GroupDrawCommand, frame: Frame, pose: SvgKitPose, painter: string, warn: PainterWarn): SvgGroupNode | null {
  if (cmd.effects?.length) warn('effects', `group effects from painter ${painter} are not written; its children are, unfiltered`);
  const constant = constantColorOf(cmd.colorMatrix);
  const recolored = constant && inConstantColor(cmd.children, constant.color);
  if (cmd.colorMatrix && !recolored) warn('colorMatrix', `a group color matrix from painter ${painter} is not written`);
  if (cmd.composite && cmd.composite !== 'source-over') {
    warn('composite', `a group composite operator from painter ${painter} is not written; its children draw source-over`);
  }
  const transform = cmd.transform ? mat3.toAffine(cmd.transform) : null;
  const toDoc = transform ? multiply(frame.toDoc, transform) : frame.toDoc;
  const alpha = frame.alpha * (cmd.alpha ?? 1) * (recolored ? constant.alpha : 1);
  const isolated = isolates(cmd);
  const children = lowerCommands(recolored || cmd.children, { toDoc, alpha: isolated ? 1 : alpha }, pose, painter, warn);
  if (children.length === 0) return null;
  return {
    kind: 'group',
    children,
    ...(transform ? { transform } : {}),
    ...(isolated && alpha !== 1 ? { opacity: alpha } : {}),
    ...(cmd.clip ? { clip: cmd.clip } : {}),
  };
}

/**
 * A command's paint as an `SvgPaint` in the frame its path is written in. A
 * `'local'` gradient or pattern is in that frame already. A `'world'` one is in the
 * document's, so it is taken back through `toDoc`; so is a `'screen'` one,
 * which a document has no screen for and reads as at an unmoved view.
 */
function paintIn(paint: Paint | undefined, toDoc: Affine, pose: SvgKitPose, warn: PainterWarn): SvgPaint {
  const out = svgPaintFromKit(paint ?? null, pose);
  if (out.kind !== 'gradient' || !inDocumentSpace(out.paint)) return out;
  return { kind: 'gradient', paint: intoFrame(toDoc, warn)(out.paint) };
}

/** A paint placed in the document's space, taken back through `toDoc`; any other as it is. */
function intoFrame(toDoc: Affine, warn: PainterWarn): (paint: Paint) => Paint {
  const back = invert(toDoc);
  if (!back || isIdentity(back)) return (paint) => paint;
  return (paint) => documentPaintThrough(paint, back, (m) => warn(`gradient:${m}`, m));
}

function isIdentity(m: Affine): boolean {
  return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;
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
