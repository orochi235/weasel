import { mat3, type GlMat3, type Rect } from '@weasel-js/geom';
import type { DeviceScale } from './deviceScale';
import type { DrawCommand } from './DrawCommand';
import { isOwnComposite } from './effects/compositeOp';
import { commandBox, type ProgramLookup, paintedBox, screenBox, type ScreenBox } from './paintedBounds';
import { hasPendingTextFaces, settledTextBox, textLayerBox } from './textBounds';

/** Screen pixels added to every bound, for antialiasing. */
export const CULL_SLACK_PX = 1;

/**
 * `cmds` without the commands that cannot put a pixel inside `rect`, where
 * `transform` maps the commands' space to screen space — `viewToMat3(view)`
 * for a world-space layer — and `dpr` is the device pixels to the screen
 * pixel the commands will be drawn at, either uniform or per axis.
 *
 * Conservative by construction: a command is dropped only when a bound that
 * encloses everything it can paint misses `rect`. Paths are bounded by their
 * control hull plus the farthest a stroke can reach (miter spikes and square
 * caps included), taking a registered paint to leave vertices where the path
 * puts them (`PaintDrawKind.programs`), images and sprites by their quads, and every bound is taken
 * through the accumulated transform as the AABB of its corners, so rotation
 * only enlarges it. Text and text layers are bounded by their laid-out
 * glyphs, so text that overflows its box is kept wherever it lands, and text
 * whose face is still loading is always kept. Shader commands are always kept, and so is a
 * group with its own `composite`, which changes the destination even where
 * the group drew nothing. A group with `effects` is kept or dropped whole, by
 * its children's bound grown by how far the effects reach (`effectsReach`, in
 * device pixels, so `dpr` converts it) and cut by its clip; one whose effects
 * do not say how far they reach is always kept. A `retain` group is kept or
 * dropped whole too, by its children's bound, so its surface is not redrawn for
 * a new `children` array. Other clips are ignored, which
 * can only keep more. A group whose children all go is dropped.
 *
 * `lookup` answers the source each custom shader is drawn from, which only a renderer knows: it goes on drawing the
 * source before while a replacement compiles, or once one failed. Without it a shader is taken to reach anywhere, so
 * a group with `effects` or `retain` holding one is kept unless its own clip puts it off `rect`.
 *
 * Returns `cmds` itself when nothing was dropped.
 */
export function cullDrawCommands(
  cmds: DrawCommand[],
  transform: GlMat3,
  rect: Rect,
  dpr: DeviceScale,
  lookup: ProgramLookup = UNKNOWN_PROGRAM,
): DrawCommand[] {
  return cullList(cmds, transform, slackBox(rect), dpr, lookup);
}

const UNKNOWN_PROGRAM: ProgramLookup = () => null;

type Box = ScreenBox;

function cullList(cmds: DrawCommand[], m: GlMat3, box: Box, dpr: DeviceScale, lookup: ProgramLookup): DrawCommand[] {
  let out: DrawCommand[] | null = null;
  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i];
    const kept = cullOne(cmd, m, box, dpr, lookup);
    if (kept === cmd) {
      out?.push(cmd);
      continue;
    }
    out ??= cmds.slice(0, i);
    if (kept) out.push(kept);
  }
  return out ?? cmds;
}

function cullOne(cmd: DrawCommand, m: GlMat3, box: Box, dpr: DeviceScale, lookup: ProgramLookup): DrawCommand | null {
  switch (cmd.kind) {
    case 'group': {
      if (isOwnComposite(cmd.composite)) return cmd;
      if ((cmd.effects && cmd.effects.length > 0) || cmd.retain !== undefined) {
        return boxMisses(commandBox(cmd, m, dpr, lookup), box) && !hasPendingTextFaces(cmd.children) ? null : cmd;
      }
      const inner = cmd.transform ? mat3.multiply(m, cmd.transform) : m;
      const children = cullList(cmd.children, inner, box, dpr, lookup);
      if (children === cmd.children) return cmd;
      return children.length === 0 ? null : { ...cmd, children };
    }
    case 'path':
    case 'image':
    case 'tile':
    case 'sprites':
      return boxMisses(paintedBox(cmd, m), box) ? null : cmd;
    case 'text':
      // Placed in view, it is kept without being measured.
      return holdsPoint(box, m, cmd.x, cmd.y) || !boxMisses(settledTextBox(cmd, m), box) ? cmd : null;
    case 'text-layer':
      return boxMisses(textLayerBox(cmd, m), box) && !hasPendingTextFaces(cmd.texts) ? null : cmd;
    default:
      return cmd;
  }
}

/**
 * True when `bounds`, taken through `transform` to screen space, cannot put a
 * pixel inside `rect` — the per-command test above, for a caller holding a box
 * rather than a command. Same slack, same NaN-keeps rule.
 */
export function boundsMissRect(
  bounds: Rect,
  transform: GlMat3,
  rect: Rect,
): boolean {
  const x0 = Math.min(bounds.x, bounds.x + bounds.width);
  const x1 = Math.max(bounds.x, bounds.x + bounds.width);
  const y0 = Math.min(bounds.y, bounds.y + bounds.height);
  const y1 = Math.max(bounds.y, bounds.y + bounds.height);
  return boxMisses(screenBox(x0, y0, x1, y1, transform), slackBox(rect));
}

function slackBox(rect: Rect): Box {
  return {
    minX: rect.x - CULL_SLACK_PX,
    minY: rect.y - CULL_SLACK_PX,
    maxX: rect.x + rect.width + CULL_SLACK_PX,
    maxY: rect.y + rect.height + CULL_SLACK_PX,
  };
}

function holdsPoint(box: Box, m: GlMat3, x: number, y: number): boolean {
  const sx = m[0] * x + m[3] * y + m[6], sy = m[1] * x + m[4] * y + m[7];
  return sx >= box.minX && sx <= box.maxX && sy >= box.minY && sy <= box.maxY;
}

/** True when `b` lies wholly outside `box`. A NaN on any side, or a `null` bound, keeps the command: one
 *  unknown axis says nothing about where the command paints, whatever the other says. */
function boxMisses(b: ScreenBox | null, box: Box): boolean {
  if (b === null || Number.isNaN(b.minX) || Number.isNaN(b.maxX) || Number.isNaN(b.minY) || Number.isNaN(b.maxY)) return false;
  return b.maxX < box.minX || b.minX > box.maxX || b.maxY < box.minY || b.minY > box.maxY;
}
