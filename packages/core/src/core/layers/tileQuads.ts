/**
 * A tiled layer's frame as draw commands: a quad for each tile draw, and, while an edit goes on, the
 * layer drawn live over the screen spots its edited tiles show in, in place of every quad there.
 */
import { pathFromD } from '@weasel-js/geom';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import type { PlaneTileKey, TileDraw, TileFrame, TileScheme } from '@weasel-js/tiles';
import { GUTTER } from './tileSplit';

/** A stale region drawn live through, while an edit goes on, may cover at most this share of the screen's spots. */
const DRAW_THROUGH_SHARE = 0.25;

type Scheme = TileScheme<PlaneTileKey, unknown>;

/** What a frame of a tiled layer draws, and how much of it stands in or draws live. */
export interface TileCommands {
  commands: DrawCommand[];
  /** Quads drawn from a coarser tile in place of a missing or fading one. */
  standIns: number;
  /** The layer was drawn live through edited spots. */
  drewLive: boolean;
}

/**
 * The commands drawing `frame`: its quads, and `live()` over the spots on screen (at `frame.level`) an
 * edited tile, one an edit met in a frame from `editedSince` on, shows in, while those spots are no
 * more than a share of the `onScreen` there are. Every quad in such a spot is left out, the coarse
 * tile under it and the finer ones over it alike, so what the edit moved does not show twice.
 */
export function tileCommandsFor(
  frame: TileFrame<PlaneTileKey, TileTexture>, scheme: Scheme, tilePx: number,
  editedSince: number, onScreen: number, live: () => DrawCommand[],
): TileCommands {
  const spots = frame.draws.map((d) => spotOf(scheme, d.at, frame.level));
  const edited = new Map<string, PlaneTileKey>();
  frame.draws.forEach((d, i) => {
    if (d.tile.stale && d.tile.dirtiedAt >= editedSince) edited.set(scheme.idOf(spots[i]!), spots[i]!);
  });
  const through = edited.size > 0 && edited.size <= Math.max(1, onScreen * DRAW_THROUGH_SHARE);
  const commands: DrawCommand[] = [];
  let standIns = 0;
  frame.draws.forEach((d, i) => {
    if (through && edited.has(scheme.idOf(spots[i]!))) return;
    commands.push(quadOf(d, scheme, tilePx));
    if (d.tile.id !== scheme.idOf(d.at)) standIns++;
  });
  if (through) commands.push({ kind: 'group', clip: unionOf([...edited.values()].map((k) => scheme.boundsOf(k))), children: live() });
  return { commands, standIns, drewLive: through };
}

/** The spot at `level` holding `at`, a spot there or a finer tile drawn inside one. */
function spotOf(scheme: Scheme, at: PlaneTileKey, level: number): PlaneTileKey {
  let k = at;
  while (scheme.levelOf(k) > level) k = scheme.parentOf(k)!;
  return k;
}

/** The tile command drawing `d`: its spot's world box, sampling its part of the tile inside the gutter. */
function quadOf(d: TileDraw<PlaneTileKey, TileTexture>, scheme: Scheme, tilePx: number): DrawCommand {
  const b = scheme.boundsOf(d.at);
  const s = d.source;
  return {
    kind: 'tile', tile: d.tile.payload, x: b[0]!, y: b[1]!, width: b[2]! - b[0]!, height: b[3]! - b[1]!,
    source: { x: GUTTER + s[0]! * tilePx, y: GUTTER + s[1]! * tilePx, width: (s[2]! - s[0]!) * tilePx, height: (s[3]! - s[1]!) * tilePx },
    ...(d.alpha < 1 ? { opacity: d.alpha } : {}),
  };
}

/** The union of disjoint boxes as one clip path. */
function unionOf(boxes: readonly Float64Array[]) {
  return pathFromD(boxes.map((b) => `M${b[0]} ${b[1]}H${b[2]}V${b[3]}H${b[0]}Z`).join(''));
}
