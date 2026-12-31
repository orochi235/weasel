import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import { refreshTextForLayout } from '../textLayout';
import type { CommandStroke, Paint } from '@weasel-js/paint';
import { markerGeneration, markerOf, type MarkerPaint } from '@weasel-js/stroke';
import { isBuiltInBoundsPaint } from '../paintToLocalUnits';
import type { DrawCommand } from '../DrawCommand';
import { effectsReach, type Effect } from '../effects/types';
import { paintDrawKindRegistry } from '../paintKinds';
import { latestTextRefillIn } from '../textBounds';

/** Each list's verdict, with the latest refill of its texts and the marker and paint kind registries' versions it was
 *  reached under. */
type Verdict = { moves: boolean; refill: number; markers: number; kinds: number; faces: number; engine: number };
const withView = new WeakMap<readonly DrawCommand[], Verdict>();
const withoutView = new WeakMap<readonly DrawCommand[], Verdict>();

/**
 * Whether `cmds`, drawn under a transform that only translates by a whole
 * number of device pixels, paint their old pixels moved by that much: what
 * lets a retained surface stand in for them through a pan.
 *
 * Not so for a custom shader, whose `bounds` are screen pixels; a paint in
 * screen units, the default, or in world units with no view matrix to follow,
 * a stroke's marker heads' own paints included, or of a registered kind that is `screenAnchored`;
 * a group whose effects do not say how far they reach, which run over the
 * drawing buffer wherever its surface lies; and a group running a
 * `screenAnchored` effect. Memoized by array, until a text in it is refilled in place or a marker is registered.
 */
export function movesWithView(cmds: readonly DrawCommand[], hasViewMatrix: boolean): boolean {
  const memo = hasViewMatrix ? withView : withoutView;
  const refill = latestTextRefillIn(cmds);
  const markers = markerGeneration();
  const kinds = paintDrawKindRegistry.getVersion();
  const faces = faceGeneration(), engine = textEngineGeneration();
  const known = memo.get(cmds);
  if (known?.refill === refill && known.markers === markers && known.kinds === kinds && known.faces === faces && known.engine === engine) return known.moves;
  const moves = cmds.every((cmd) => commandMoves(cmd, hasViewMatrix));
  memo.set(cmds, { moves, refill, markers, kinds, faces, engine });
  return moves;
}

function commandMoves(cmd: DrawCommand, hasViewMatrix: boolean): boolean {
  switch (cmd.kind) {
    case 'group':
      if (cmd.effects && cmd.effects.length > 0 && !effectsMove(cmd.effects)) return false;
      return movesWithView(cmd.children, hasViewMatrix);
    case 'path':
      return paintMoves(cmd.fill?.paint, hasViewMatrix) && paintMoves(cmd.stroke?.paint, hasViewMatrix)
        && markersMove(cmd.stroke, hasViewMatrix);
    case 'text':
      refreshTextForLayout(cmd);
      return cmd.runs.every((run) => paintMoves(run.fill?.paint, hasViewMatrix) && paintMoves(run.stroke?.paint, hasViewMatrix));
    case 'text-layer':
      return cmd.texts.every((text) => commandMoves(text, hasViewMatrix));
    case 'image':
    case 'tile':
    case 'sprites':
      return true;
    case 'shader':
      return false;
  }
}

function effectsMove(effects: readonly Effect[]): boolean {
  return Number.isFinite(effectsReach(effects)) && !effects.some((e) => e.screenAnchored);
}

/** A stroke's marker heads paint in their entry's own paint, unless it is the line's (`'line'`). */
function markersMove(stroke: CommandStroke | undefined, hasViewMatrix: boolean): boolean {
  if (!stroke) return true;
  const own = (p: MarkerPaint | undefined): boolean => {
    if (p === undefined || typeof p === 'string') return true;
    return paintMoves(p, hasViewMatrix, isBuiltInBoundsPaint(p));
  };
  return [stroke.markerStart, stroke.markerMid, stroke.markerEnd].every((ref) => {
    const entry = markerOf(ref);
    return !entry || (own(entry.fill) && (!entry.outline || own(entry.outline.paint)));
  });
}

function paintMoves(paint: Paint | undefined, hasViewMatrix: boolean, resolveBounds = false): boolean {
  if (!paint || paint.kind === undefined || paint.kind === 'solid') return true;
  if (paintDrawKindRegistry.get(paint.kind)?.screenAnchored) return false;
  const units = 'units' in paint ? paint.units : undefined;
  return resolveBounds || units === 'local' || (units === 'world' && hasViewMatrix);
}
