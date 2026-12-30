import type { DrawCommand } from '../DrawCommand';
import { canDrawTileOverlay, readsTileBackdrop, type DrawContext } from '../draw';
import { holdsRawFragShader } from '../paintedBounds';
import type { DrawnPrograms } from '../draw/drawContext';
import { drawInPass, drawStream } from '../drawStream';
import { windowProjection } from '../draw/effects';
import type { GpuDevice, GpuTarget } from '../gpu/types';
import type { TileTexture, TileTextures } from './TileTextures';
import type { GlMat3, Rect } from '@weasel-js/geom';

/** The frame context that draws into a scratch buffer, `view` the content's world → tile CSS pixels where the caller gave it. */
type BakeContext = (target: NonNullable<DrawContext['renderTarget']>, view: GlMat3 | undefined, dpr: number) => DrawContext;

/**
 * Draw `commands` into a new tile `size` texels a side. The commands are in the tile's own CSS pixel
 * space, y down, as a frame's are in CSS pixels; `contextFor` builds the frame
 * context that draws into the scratch buffer. The canvas's frame is untouched: bake before `render`.
 */
export function bakeTile(
  tiles: TileTextures, gpu: GpuDevice, commands: readonly DrawCommand[], size: number,
  contextFor: BakeContext, view?: GlMat3, dpr = 1,
): TileTexture {
  drawTile(gpu, tiles.scratchFor(size), commands, size, contextFor, true, view, dpr);
  return tiles.keep(size);
}

/** Draw `commands` into `scratch`, `size` texels a side, clearing it first when `clear`. */
function drawTile(
  gpu: GpuDevice, scratch: GpuTarget, commands: readonly DrawCommand[], size: number,
  contextFor: BakeContext, clear: boolean, view: GlMat3 | undefined, dpr: number, part?: Rect,
): void {
  const window = { x: 0, y: 0, width: size, height: size };
  const pass = {
    target: scratch, viewport: window,
    ...(part && { scissor: { ...part, y: size - part.y - part.height } }),
  };
  const renderTarget = { pass, fragOrigin: [0, 0] as const, window };
  gpu.beginFrame();
  gpu.beginPass({ ...pass, ...(clear ? { clear: { color: true, stencil: true } } : {}) });
  drawInPass(gpu, pass, () => {
    const ctx: DrawContext = {
      ...contextFor(renderTarget, view, dpr),
      widthCss: size / dpr, heightCss: size / dpr, deviceWidth: size, deviceHeight: size,
      projection: windowProjection(window, dpr),
    };
    drawStream(ctx, commands, [], [], ctx.stats ?? { drawCalls: 0 });
  });
}

/**
 * A tile baked over several calls, for one too costly to draw in a frame: each `draw` adds commands
 * over what the earlier ones drew, and `finish` keeps the result as a tile.
 */
export interface TileBake {
  readonly size: number;
  /** Draw over what is there. Commands use tile CSS pixels. `part` clips in texels from the top left. */
  draw(commands: readonly DrawCommand[], part?: Rect): boolean;
  /** Keep what was drawn as a tile, or null where the context was lost. Ends the bake, though it throws. */
  finish(): TileTexture | null;
  /** End the bake and free what it holds. Idempotent. */
  cancel(): void;
}

/** Whether commands can be cached in world-space tiles. */
export function canBakeTiles(
  commands: readonly DrawCommand[],
  programs: DrawnPrograms = {},
): boolean {
  return !readsTileBackdrop(commands, programs) &&
    !holdsRawFragShader(commands, programs.drawnProgramSource, programs.drawnProgramEpoch, true);
}

/** A renderer's baked tiles: what a tiled layer bakes into and draws from. */
export interface RendererTiles {
  canBake(commands: readonly DrawCommand[]): boolean;
  canDrawClipped(commands: readonly DrawCommand[]): boolean;
  /**
   * Draw `commands`, in a tile's own CSS pixel space (y down), into a new texture
   * `size` texels a side. Call between frames, never inside `render`. Null where the context is
   * lost. Kept until `release`, or until the context is lost, which bumps `generation`. Throws a
   * `RangeError` for a `size` past the device's largest texture side. `view` is the content's world → tile
   * CSS pixels, which a paint with `units: 'world'` is placed by; without it one is placed in the tile's CSS pixels. `dpr` sets the texels per CSS pixel and defaults to 1.
   */
  bake(commands: readonly DrawCommand[], size: number, view?: GlMat3, dpr?: number): TileTexture | null;
  /** Start a tile `size` texels a side baked over several calls, cleared to transparent; null where
   *  the context is lost. Call between frames, as `bake`, which also says which sizes throw and what `view` is. */
  begin(size: number, view?: GlMat3, dpr?: number): TileBake | null;
  release(tile: TileTexture): void;
  /** Free the scratch buffer bakes draw in, once a frame baked nothing. */
  idle(): void;
  /** GPU memory the tiles hold, the pool and the scratch buffer included. */
  readonly bytes: number;
  readonly count: number;
  /** Moves when every tile was lost at once: a holder starts over. */
  readonly generation: number;
}

export class BakedTiles implements RendererTiles {
  constructor(
    private readonly textures: TileTextures,
    private readonly gpu: GpuDevice,
    private readonly usable: () => boolean,
    private readonly beginFrame: () => void,
    private readonly contextFor: BakeContext,
    private readonly endFrame: () => void,
    /** Bind the canvas again: a caller sharing the context may clear or draw before the next frame. */
    private readonly restoreCanvas: () => void,
    private readonly programs: () => DrawnPrograms = () => ({}),
  ) {}

  /** Run `step`, which binds buffers of its own, and leave the canvas bound whether it returns or throws. */
  private offscreen<T>(step: () => T): T {
    try {
      return step();
    } finally {
      if (this.usable()) this.restoreCanvas();
    }
  }

  canDrawClipped(commands: readonly DrawCommand[]): boolean {
    return canDrawTileOverlay(commands, this.programs());
  }

  canBake(commands: readonly DrawCommand[]): boolean {
    return canBakeTiles(commands, this.programs());
  }

  bake(commands: readonly DrawCommand[], size: number, view?: GlMat3, dpr = 1): TileTexture | null {
    if (!this.usable()) return null;
    return this.offscreen(() => {
      this.beginFrame();
      try {
        return bakeTile(this.textures, this.gpu, commands, size, this.contextFor, view, dpr);
      } finally {
        this.endFrame();
      }
    });
  }

  begin(size: number, view?: GlMat3, dpr = 1): TileBake | null {
    if (!this.usable()) return null;
    const bakeView = view?.slice();
    const run = (scratch: GpuTarget, commands: readonly DrawCommand[], clear: boolean, part?: Rect) => {
      this.beginFrame();
      try {
        drawTile(this.gpu, scratch, commands, size, this.contextFor, clear, bakeView, dpr, part);
      } finally {
        this.endFrame();
      }
    };
    const scratch = this.offscreen(() => {
      const scratch = this.textures.ownScratch(size);
      try {
        run(scratch, [], true);
        return scratch;
      } catch (err) {
        this.textures.free(scratch);
        throw err;
      }
    });
    const generation = this.textures.generation;
    let open = true;
    const live = () => open && this.usable() && this.textures.generation === generation;
    const cancel = () => {
      open = false;
      this.textures.free(scratch);
    };
    return {
      size,
      draw: (commands, part) => {
        if (!live()) return false;
        try {
          this.offscreen(() => run(scratch, commands, false, part));
          return true;
        } catch (err) {
          cancel();
          throw err;
        }
      },
      finish: () => {
        try {
          return live() ? this.offscreen(() => this.textures.keep(size, scratch)) : null;
        } finally {
          cancel();
        }
      },
      cancel,
    };
  }

  release(tile: TileTexture): void {
    this.textures.release(tile);
  }

  idle(): void {
    this.textures.dropScratch();
  }

  get bytes(): number { return this.textures.bytes; }
  get count(): number { return this.textures.count; }
  get generation(): number { return this.textures.generation; }
}
