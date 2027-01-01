import { deviceIsLost } from './deviceLoss';
/** Render targets on a WebGPU device: offscreen ones, the canvas's, the
 *  resolve out of a multisampled one, and reading ids and the canvas back. Rects arrive
 *  counted from the bottom-left, as the layer counts them, and are turned
 *  over here. */
import type { ResolveExtent } from '../resolveTarget';
import { mipChainTexels } from '../textureSize';
import type { GpuFilter, GpuRect, GpuTarget, GpuTargetDesc } from '../types';
import { BufferUsage, MapMode, TextureUsage } from './flags';
import { createTexture, dropMips, textureExtent, type ResourceHost, type Tracked, type WgpuTexture } from './wgpuResources';

export const DEPTH_STENCIL: GPUTextureFormat = 'depth24plus-stencil8';
const ATTACHMENT = TextureUsage.RENDER_ATTACHMENT | TextureUsage.COPY_SRC | TextureUsage.COPY_DST;

/** What a pass draws into, offscreen or the canvas. */
export interface PassAttachments {
  readonly width: number;
  readonly height: number;
  readonly sampleCount: 1 | 4;
  readonly format: GPUTextureFormat;
  readonly stencil: boolean;
  readonly hasIds: boolean;
  /** Its formats, samples and attachments, as a pipeline key. */
  readonly key: string;
  /** Textures a draw in the pass must not sample. */
  readonly attached: ReadonlySet<WgpuTexture>;
  usesAttachment(object: { destroy(): void }): boolean;
  colorView(): GPUTextureView;
  resolveView(): GPUTextureView | undefined;
  idsView(): GPUTextureView | undefined;
  depthView(): GPUTextureView | undefined;
  markUsed(serial: number): void;
  /** Sample level 0 alone of the textures a write to its color, its ids, or both leaves with stale mipmaps; absent
   *  where nothing drawn into is sampled. */
  dropMips?(color: boolean, ids: boolean, answer?: Promise<boolean | undefined>): void;
  /** Encode presentation before submitting the commands that draw into it. */
  finish?(encoder: GPUCommandEncoder): void;
}

export interface WgpuTarget extends GpuTarget, PassAttachments, Tracked {
  readonly color: WgpuTexture | null;
  readonly ids: WgpuTexture | null;
  /** The color of a multisampled target. */
  readonly msaa: GPUTexture | null;
  readonly depth: GPUTexture | null;
  /** A single-sampled copy a multisampled target resolves through. */
  resolved: GPUTexture | null;
}

function attachmentKey(format: GPUTextureFormat, samples: number, stencil: boolean, ids: boolean): string {
  return `${format}x${samples}${stencil ? 's' : ''}${ids ? 'i' : ''}`;
}

function emptyTexture(host: ResourceHost, width: number, height: number, filter: GpuFilter): WgpuTexture {
  const texture = createTexture(host, 'rgba8', { min: filter, mag: filter, wrapS: 'clamp', wrapT: 'clamp' }, { width, height, data: null });
  texture.attachment = true;
  return texture;
}

/** A view of `texture`'s level 0 alone, as a render attachment must be whatever the sampling view reads, made again
 *  whenever the texture changes. */
function createLevelZeroView(texture: WgpuTexture): () => GPUTextureView {
  let version = -1;
  let view: GPUTextureView | null = null;
  return () => {
    if (!view || texture.version !== version) {
      view = texture.gpu.createView({ baseMipLevel: 0, mipLevelCount: 1 });
      version = texture.version;
    }
    return view;
  };
}

/** The bytes an RGBA8 texture's levels take. */
function mipChainBytes(texture: WgpuTexture | null): number {
  return texture ? mipChainTexels(texture.gpu.width, texture.gpu.height, texture.mipLevels) * 4 : 0;
}

export function createTarget(host: ResourceHost, desc: GpuTargetDesc): WgpuTarget {
  const { width, height } = desc;
  // WebGPU multisamples only 4×: any count past 1 gets that, and is reported as it was made.
  const samples: 1 | 4 = (desc.samples ?? 0) > 1 ? 4 : 1;
  if (samples > 1 && desc.ids) throw new Error('weasel: a multisampled target cannot have ids: its two color attachments would differ in sample count');
  if (desc.opaque) throw new Error('weasel: WebGPU makes no opaque target: its canvas always has alpha');
  const device = host.device;
  // Every attachment is made at least 1×1, as `gpuTexture` makes the color; a 0 dimension is invalid.
  const size = textureExtent(device, width, height);
  const color = samples === 1 ? emptyTexture(host, width, height, desc.filter ?? 'nearest') : null;
  const msaa = samples === 1 ? null
    : device.createTexture({ label: 'target color ×4', size, format: 'rgba8unorm', sampleCount: 4, usage: TextureUsage.RENDER_ATTACHMENT });
  const ids = desc.ids ? emptyTexture(host, width, height, 'nearest') : null;
  const stencil = desc.stencil === true;
  const depth = stencil
    ? device.createTexture({ label: 'target stencil', size, format: DEPTH_STENCIL, sampleCount: samples, usage: TextureUsage.RENDER_ATTACHMENT })
    : null;
  const msaaView = msaa?.createView();
  const depthView = depth?.createView();
  const attached = new Set<WgpuTexture>([color, ids].filter((t): t is WgpuTexture => t !== null));
  // The color and ids textures are counted with every mip level they hold.
  const perPixel = samples * ((msaa ? 4 : 0) + (stencil ? 4 : 0));
  const target: WgpuTarget = {
    kind: 'target', width, height, samples: samples === 4 ? 4 : 0, sampleCount: samples, color, ids, msaa, depth, resolved: null, usedIn: -1,
    format: 'rgba8unorm', stencil, hasIds: ids !== null, key: attachmentKey('rgba8unorm', samples, stencil, ids !== null), attached,
    get bytes() { return size[0] * size[1] * (perPixel + (this.resolved ? 4 : 0)) + mipChainBytes(color) + mipChainBytes(ids); },
    usesAttachment: (object) => object === color?.gpu || object === ids?.gpu || object === msaa || object === depth,
    colorView: color ? createLevelZeroView(color) : () => msaaView!,
    resolveView: () => undefined,
    idsView: ids ? createLevelZeroView(ids) : () => undefined,
    depthView: () => depthView,
    markUsed(serial) {
      this.usedIn = serial;
      if (color) color.usedIn = serial;
      if (ids) ids.usedIn = serial;
    },
    dropMips(writesColor, writesIds, answer) {
      if (writesColor && color) dropMips(color, answer);
      if (writesIds && ids) dropMips(ids, answer);
    },
  };
  return target;
}

export function deleteTarget(host: ResourceHost, target: WgpuTarget): void {
  for (const t of [target.color, target.ids]) {
    if (!t) continue;
    t.deleted = true;
    t.pendingMipWrites = undefined;
    host.retire(t.gpu, t.usedIn);
  }
  for (const t of [target.msaa, target.depth, target.resolved]) if (t) host.retire(t, target.usedIn);
}

/** The canvas: drawn into a color buffer of its own with a stencil, 4×
 *  multisampled by default, which every pass ends by resolving or copying into
 *  the context's texture. The buffer keeps what was drawn from pass to pass
 *  and frame to frame, as a renderer sharing the canvas with others needs. */
export class CanvasTarget implements PassAttachments {
  readonly stencil = true;
  readonly hasIds = false;
  readonly key: string;
  readonly attached = new Set<WgpuTexture>();
  private color: GPUTexture | null = null;
  /** The multisampled color resolved, which outlives the frame it was drawn
   *  in as a WebGL canvas's preserved buffer does, so it can be read back. */
  private resolved: GPUTexture | null = null;
  private depth: GPUTexture | null = null;
  private allocationWidth = 0;
  private allocationHeight = 0;
  private views: { color: GPUTextureView; resolved?: GPUTextureView; depth: GPUTextureView } | null = null;

  constructor(
    private readonly host: ResourceHost,
    private readonly canvas: HTMLCanvasElement | OffscreenCanvas,
    private readonly context: GPUCanvasContext,
    readonly format: GPUTextureFormat,
    readonly sampleCount: 1 | 4,
  ) {
    this.key = attachmentKey(format, sampleCount, true, false);
  }

  get width(): number { return this.canvas.width; }
  get height(): number { return this.canvas.height; }

  /** Make the multisampled buffers match the canvas, keeping them while they do. */
  private ensure(): { color: GPUTextureView; resolved?: GPUTextureView; depth: GPUTextureView } {
    // A zero-sized canvas still gets 1×1 buffers, which have to count as matching it.
    const width = Math.max(1, this.width);
    const height = Math.max(1, this.height);
    if (this.views && this.matchesCanvas()) return this.views;
    this.dispose();
    this.allocationWidth = this.width;
    this.allocationHeight = this.height;
    const size = [width, height];
    const device = this.host.device;
    const sampleCount = this.sampleCount;
    const single = TextureUsage.RENDER_ATTACHMENT | TextureUsage.COPY_SRC;
    this.color = device.createTexture({
      label: 'canvas color', size, format: this.format, sampleCount, usage: sampleCount === 1 ? single : TextureUsage.RENDER_ATTACHMENT,
    });
    if (sampleCount === 4) this.resolved = device.createTexture({ label: 'canvas resolved', size, format: this.format, usage: single });
    this.depth = device.createTexture({ label: 'canvas stencil', size, format: DEPTH_STENCIL, sampleCount, usage: TextureUsage.RENDER_ATTACHMENT });
    this.views = { color: this.color.createView(), resolved: this.resolved?.createView(), depth: this.depth.createView() };
    return this.views;
  }

  /** What the last frame drew, single-sampled; null before the first, and once the canvas is resized after it, as
   *  resizing a WebGL canvas clears its buffer. */
  frameTexture(): GPUTexture | null {
    const drawn = this.drawn();
    if (drawn && !this.matchesCanvas()) {
      this.dispose();
      return null;
    }
    return drawn;
  }

  private matchesCanvas(): boolean {
    return this.allocationWidth === this.width && this.allocationHeight === this.height;
  }

  private drawn(): GPUTexture | null { return this.resolved ?? this.color; }

  usesAttachment(object: { destroy(): void }): boolean {
    return this.matchesCanvas() && (object === this.color || object === this.resolved || object === this.depth);
  }

  colorView(): GPUTextureView { return this.ensure().color; }
  resolveView(): GPUTextureView | undefined { return this.ensure().resolved; }
  idsView(): undefined { return undefined; }
  depthView(): GPUTextureView { return this.ensure().depth; }
  markUsed(): void {}

  finish(encoder: GPUCommandEncoder): void {
    const frame = this.frameTexture();
    // A canvas with no area has no valid current texture, and copying into one voids the submit.
    if (!frame || this.width === 0 || this.height === 0) return;
    const into = this.context.getCurrentTexture();
    const width = Math.min(frame.width, into.width);
    const height = Math.min(frame.height, into.height);
    encoder.copyTextureToTexture({ texture: frame }, { texture: into }, [width, height]);
  }

  dispose(): void {
    for (const t of [this.color, this.resolved, this.depth]) if (t) this.host.retire(t);
    this.color = this.resolved = this.depth = null;
    this.views = null;
  }

  /** Free the buffers and give up the context's configuration, its presentation textures with it, for good. */
  release(): void {
    this.dispose();
    this.context.unconfigure();
  }
}

/** A rect counted from the bottom of something `height` tall, counted from its top. */
export function topDown(rect: GpuRect, height: number): GpuRect {
  return { x: rect.x, y: height - rect.y - rect.height, width: rect.width, height: rect.height };
}

/** Encode the copy `extent` names (`clipResolve`, never empty) of `source` into `dest`, resolving `source` first
 *  where it is multisampled. */
export function encodeResolve(
  host: ResourceHost, encoder: GPUCommandEncoder, source: WgpuTarget, dest: WgpuTarget, extent: ResolveExtent,
): void {
  const { sx, sy, dx, dy, width: w, height: h } = extent;
  let from: GPUTexture;
  if (source.msaa) {
    source.resolved ??= host.device.createTexture({ label: 'target resolved', size: [source.msaa.width, source.msaa.height], format: 'rgba8unorm', usage: ATTACHMENT });
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: source.msaa.createView(), resolveTarget: source.resolved.createView(), loadOp: 'load', storeOp: 'store' }],
    });
    pass.end();
    from = source.resolved;
  } else {
    from = source.color!.gpu;
  }
  dropMips(dest.color!);
  encoder.copyTextureToTexture(
    { texture: from, origin: [sx, source.height - sy - h] },
    { texture: dest.color!.gpu, origin: [dx, dest.height - dy - h] },
    [w, h],
  );
}

/** Encode reading `rect` of the id attachment; the promise, once the encoder
 *  is submitted, holds its texels with rows bottom-up. */
export function encodeReadIds(
  device: GPUDevice, encoder: GPUCommandEncoder, target: WgpuTarget, rect: GpuRect,
): () => Promise<Uint8Array> {
  return encodeReadTexture(device, encoder, target.ids?.gpu ?? null, target.width, target.height, rect);
}

/** Encode reading `rect` of an RGBA8 `texture` `height` tall; the promise,
 *  once the encoder is submitted, holds its texels with rows bottom-up, and
 *  zeros wherever the rect falls off the texture. */
export function encodeReadTexture(
  device: GPUDevice, encoder: GPUCommandEncoder, texture: GPUTexture | null, logicalWidth: number, height: number, rect: GpuRect,
): () => Promise<Uint8Array> {
  const { width, height: rows } = rect;
  const from = topDown(rect, height);
  const x0 = Math.max(0, from.x);
  const y0 = Math.max(0, from.y);
  const copyWidth = texture ? Math.min(logicalWidth, from.x + width) - x0 : 0;
  const copyRows = texture ? Math.min(height, from.y + rows) - y0 : 0;
  if (copyWidth <= 0 || copyRows <= 0 || !texture) return () => Promise.resolve(new Uint8Array(width * rows * 4));
  const stride = Math.ceil((copyWidth * 4) / 256) * 256;
  const rowsPerBand = Math.floor(device.limits.maxBufferSize / stride);
  if (rowsPerBand < 1) throw new RangeError('weasel: a texture readback row exceeds the WebGPU buffer size limit');
  const bands: { buffer: GPUBuffer; start: number; count: number }[] = [];
  try {
    for (let start = 0; start < copyRows; start += rowsPerBand) {
      const count = Math.min(rowsPerBand, copyRows - start);
      const buffer = device.createBuffer({ size: stride * count, usage: BufferUsage.COPY_DST | BufferUsage.MAP_READ });
      bands.push({ buffer, start, count });
      encoder.copyTextureToBuffer(
        { texture, origin: [x0, y0 + start] }, { buffer, bytesPerRow: stride, rowsPerImage: count }, [copyWidth, count],
      );
    }
  } catch (error) {
    for (const { buffer } of bands) buffer.destroy();
    throw error;
  }
  return async () => {
    try {
      const out = new Uint8Array(width * rows * 4);
      const column = (x0 - from.x) * 4;
      for (const { buffer, start, count } of bands) {
        await buffer.mapAsync(MapMode.READ);
        try {
          const mapped = new Uint8Array(buffer.getMappedRange());
          for (let row = 0; row < count; row++) {
            const into = rows - 1 - (y0 - from.y + start + row);
            out.set(mapped.subarray(row * stride, row * stride + copyWidth * 4), into * width * 4 + column);
          }
        } finally {
          buffer.unmap();
        }
      }
      return out;
    } catch (error) {
      if (deviceIsLost(device)) return new Uint8Array(width * rows * 4);
      throw error;
    } finally {
      for (const { buffer } of bands) buffer.destroy();
    }
  };
}
