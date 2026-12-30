/**
 * A tiled layer's frame as draw commands: a quad for each tile draw, those of a spot still fading added
 * together in a buffer of their own, and, while an edit goes on, the layer drawn live over the screen
 * spots its edited tiles show in, in place of every quad there.
 */
import { pathFromD } from '@weasel-js/geom';
import { canDrawTileOverlay, type DrawCommand, type TileTexture } from '@weasel-js/renderer';
import { boxesMeet, type PlaneTileKey, type TileBox, type TileDraw, type TileFrame, type TileScheme } from '@weasel-js/tiles';
import { GUTTER } from './tileSplit';

/** A stale region drawn live through, while an edit goes on, may cover at most this share of the screen's spots. */
const DRAW_THROUGH_SHARE = 0.25;

type Scheme = TileScheme<PlaneTileKey, unknown>;

/** What a frame of a tiled layer draws, and how much of it stands in or draws live. */
export interface TileCommands {
  commands: DrawCommand[];
  /** Quads drawn from a coarser or finer tile in place of a missing or fading one. */
  standIns: number;
  /** The layer was drawn live over some spots. */
  drewLive: boolean;
  /** It was for an edit, whose tiles rebake once it holds still. */
  editing: boolean;
}

/**
 * The commands drawing `frame`: its quads, and `live()` over the spots on screen (at `frame.level`) an
 * edited tile, one an edit met in a frame from `editedSince` on, shows in, while those spots are no
 * more than a share of the `onScreen` there are, and over every spot meeting `over`. Every quad in
 * such a spot is left out, the coarse tile under it and the finer ones over it alike, so what the edit
 * moved does not show twice.
 */
export function tileCommandsFor(
  frame: TileFrame<PlaneTileKey, TileTexture>, scheme: Scheme, tilePx: number,
  editedSince: number, onScreen: readonly PlaneTileKey[], over: 'all' | readonly TileBox[], live: () => DrawCommand[],
  canDrawClipped: (commands: readonly DrawCommand[]) => boolean = canDrawTileOverlay,
): TileCommands {
  const spots = frame.draws.map((d) => spotOf(scheme, d.at, frame.level));
  const edited = new Map<string, PlaneTileKey>();
  frame.draws.forEach((d, i) => {
    if (d.tile.stale && d.tile.dirtiedAt >= editedSince) edited.set(scheme.idOf(spots[i]!), spots[i]!);
  });
  const editing = edited.size > 0 && edited.size <= Math.max(1, onScreen.length * DRAW_THROUGH_SHARE);
  if (!editing) edited.clear();
  if (over.length > 0) {
    for (const k of onScreen) {
      if (over === 'all' || over.some((b) => boxesMeet(b, scheme.boundsOf(k), 2))) edited.set(scheme.idOf(k), k);
    }
  }
  const overlay = edited.size > 0 ? live() : undefined;
  if (overlay && !canDrawClipped(overlay)) return { commands: overlay, standIns: 0, drewLive: true, editing };
  const commands: DrawCommand[] = [];
  let standIns = 0;
  const passesOver = new Map<string, number>();
  for (const [i, d] of frame.draws.entries()) {
    const id = scheme.idOf(spots[i]!);
    passesOver.set(id, Math.max(passesOver.get(id) ?? 0, d.pass));
  }
  const passes: DrawCommand[][] = [];
  frame.draws.forEach((d, i) => {
    const spot = scheme.idOf(spots[i]!);
    if (overlay && edited.has(spot)) return;
    // A spot with one pass over it has no second share to add to.
    (d.alpha >= 1 || passesOver.get(spot) === 0 ? commands : (passes[d.pass] ??= [])).push(quadOf(d, scheme, tilePx));
    if (d.tile.id !== spot) standIns++;
  });
  const shares = passes.filter((p) => p !== undefined);
  if (shares.length > 0) commands.push(sumOf(shares));
  if (overlay) commands.push({ kind: 'group', clip: unionOf([...edited.values()].map((k) => scheme.boundsOf(k))), children: overlay });
  return { commands, standIns, drewLive: overlay !== undefined, editing };
}

/** Passes of quads added together, each a share of what it covers: in a buffer of their own, since adding straight to
 *  the canvas would add to what lies under the layer. The canvas's multiply of each quad's opacity makes it a share. */
function sumOf([first, ...rest]: readonly DrawCommand[][]): DrawCommand {
  return {
    kind: 'group', isolate: true,
    children: [...first!, ...rest.map((children): DrawCommand => ({ kind: 'group', composite: 'lighter', children }))],
  };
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
