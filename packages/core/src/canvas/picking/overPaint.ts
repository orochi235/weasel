/** What a container painted over its children, as the regions a pick tests: one or more for each command that paints. */
import {
  boundsOfPaths, invert, mat3, multiply, PATH_L, PATH_M, PATH_Z, transformPath, viewToMat3, type Affine, type Path, type Rect,
} from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { hasMarker } from '@weasel-js/paint';
import { commandsBox, SPRITE_STRIDE, type DrawCommand } from '@weasel-js/renderer';
import { createPart } from '@weasel-js/registry';
import { outsideGeneration } from 'core/scene/derived/outsideReads';
import type { View } from 'core/viewport/view';
import { strokePartsOfLocal } from 'domains/paths/strokeRegion';
import { dashRegionGeneration } from '../nodeShapes/pickOutline';

/** One container's paint over its children, in the world it is drawn in. */
export interface OverPaint {
  /** Holds every region, or null where nothing bounds the paint. */
  readonly box: Rect | null;
  /** The regions painted, in no order that matters. */
  readonly regions: readonly Path[];
}

const WHOLE: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

interface Kept { key: readonly number[]; box?: Rect | null; regions?: readonly Path[] }

/** The walk hands over a new array each time it paints, so what is worked out from one is kept with it. */
const keptOf = createPart((_commands: readonly DrawCommand[]): Kept => ({ key: [] }));

/** `commands` as a pick reads them, drawn under `view`: lengths in screen pixels are sized there. */
export function overPaintOf(commands: readonly DrawCommand[], view: View = WHOLE): OverPaint {
  const kept = keptOf(commands);
  const key = [view.x, view.y, view.scale.x, view.scale.y, outsideGeneration(), dashRegionGeneration()];
  if (kept.key.length !== key.length || key.some((n, i) => kept.key[i] !== n)) {
    kept.key = key;
    delete kept.box;
    delete kept.regions;
  }
  return {
    get box() { return kept.box === undefined ? (kept.box = boxUnder(commands, view)) : kept.box; },
    get regions() {
      if (kept.regions === undefined) {
        const out: Path[] = [];
        collect(commands, [1, 0, 0, 1, 0, 0], null, view, out);
        kept.regions = out;
      }
      return kept.regions;
    },
  };
}

/** Let `to` answer with what was worked out from `from`, which painted the same. */
export function keepOverPaint(from: readonly DrawCommand[], to: readonly DrawCommand[]): void {
  Object.assign(keptOf(to), keptOf(from));
}

/** The world box of `commands`, measured on the screen `view` draws them on. */
function boxUnder(commands: readonly DrawCommand[], view: View): Rect | null {
  const box = commandsBox([{ kind: 'group', transform: viewToMat3(view), children: commands as DrawCommand[] }]);
  return box === null ? null : toWorld(box, view);
}

function toWorld(box: Rect, { x, y, scale }: View): Rect {
  const x0 = box.x / scale.x + x, x1 = (box.x + box.width) / scale.x + x;
  const y0 = box.y / scale.y + y, y1 = (box.y + box.height) / scale.y + y;
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
}

/** Push the regions `commands` paint under `at`, each cut to `clip`. An effect's spread is left out, as it is from a
 *  node's own hit region. */
function collect(commands: readonly DrawCommand[], at: Affine, clip: Path | null, view: View, out: Path[]): void {
  const put = (world: Path): void => {
    const cut = clip === null ? world : pathIntersect(world, clip);
    if (cut.kind === 'rect' || cut.commands.length > 0) out.push(cut);
  };
  const place = (path: Path): void => put(transformPath(path, at, { expandCorners: true }));
  for (const cmd of commands) {
    switch (cmd.kind) {
      case 'group': {
        if (cmd.alpha !== undefined && cmd.alpha <= 0) break;
        const inner = cmd.transform ? multiply(at, mat3.toAffine(cmd.transform)) : at;
        if (invert(inner) === null) break;
        const own = cmd.clip ? transformPath(cmd.clip, inner, { expandCorners: true }) : null;
        collect(cmd.children, inner, own === null ? clip : clip === null ? own : pathIntersect(clip, own), view, out);
        break;
      }
      case 'path': {
        if (cmd.fill?.paint) place(cmd.path);
        if (cmd.stroke && (cmd.stroke.paint || hasMarker(cmd.stroke))) {
          for (const part of strokePartsOfLocal(cmd.path, cmd.stroke, at, { scale: view.scale })) put(part.path);
        }
        break;
      }
      case 'image':
      case 'tile':
        if ((cmd.opacity ?? 1) > 0) place(upright(cmd.x, cmd.y, cmd.width, cmd.height));
        break;
      case 'sprites': {
        const quads = spriteQuads(cmd.sprites);
        if (quads !== null) place(quads);
        break;
      }
      case 'text-layer':
        collect(cmd.texts, at, clip, view, out);
        break;
      case 'text': {
        const box = commandsBox([cmd]);
        if (box !== null) place({ kind: 'rect', ...box });
        break;
      }
      case 'shader': {
        // Drawn over its bounds in screen pixels, whatever it is nested in.
        const box = commandsBox([cmd]);
        if (box !== null) put({ kind: 'rect', ...toWorld(box, view) });
        break;
      }
    }
  }
}

function upright(x: number, y: number, width: number, height: number): Path & Rect {
  return { kind: 'rect', x: Math.min(x, x + width), y: Math.min(y, y + height), width: Math.abs(width), height: Math.abs(height) };
}

/** Every sprite's quad as one path, all wound alike, or null for none that shows. */
function spriteQuads(sprites: Float32Array): Path | null {
  const commands: number[] = [], coords: number[] = [];
  for (let i = 0; i + SPRITE_STRIDE <= sprites.length; i += SPRITE_STRIDE) {
    if (sprites[i + 8]! <= 0) continue;
    const { x, y, width, height } = upright(sprites[i]!, sprites[i + 1]!, sprites[i + 2]!, sprites[i + 3]!);
    commands.push(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z);
    coords.push(x, y, x + width, y, x + width, y + height, x, y + height);
  }
  return commands.length === 0 ? null
    : { kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero' };
}

/** Whether `paint` can reach into `box`. */
export function overPaintMeets(paint: OverPaint, box: Rect): boolean {
  const b = paint.box ?? boundsOfPaths(paint.regions);
  return b !== null && b.x <= box.x + box.width && box.x <= b.x + b.width && b.y <= box.y + box.height && box.y <= b.y + b.height;
}
