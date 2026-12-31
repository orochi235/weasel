/** Buffers, geometry, textures and samplers on a WebGPU device. */
import type {
  GpuBuffer, GpuBufferUsage, GpuGeometry, GpuGeometryDesc, GpuSampling, GpuTexture,
  GpuTextureData, GpuTextureFormat,
} from '../types';
import { isVectorImageSrc, rasterizeImageElement } from '../../images/imageLoader';
import { BufferUsage, TextureUsage } from './flags';
import { packedStride } from '../vertexLayout';
import { textureSize } from '../textureSize';
import { bytesOf, checkBufferWrite, checkIndices } from '../bufferWrite';
import { checkAttachmentWrite, checkTextureWrite, normalizedTextureData, TEXEL_BYTES } from '../textureWrite';

/** Something a command in the open encoder may read, which a write must not
 *  overtake: queue writes land before the encoder's commands run. */
export interface Tracked {
  /** The serial of the last encoder that used it. */
  usedIn: number;
}

/** What resource code needs of the device. */
export interface ResourceHost {
  readonly device: GPUDevice;
  /** Submit the open encoder first if it uses `resource`. */
  beforeWrite(resource: Tracked): void;
  /** Destroy `object` once nothing pending can still use it: at once where `usedIn`, the serial of the last encoder
   *  that used it, is not the open encoder's, and after the open encoder is submitted otherwise or when unknown. */
  retire(object: { destroy(): void }, usedIn?: number): void;
  /** The open encoder's serial, which `Tracked.usedIn` holds for what it uses. */
  readonly serial: number;
  /** Run `encode` outside the open pass, which resumes after it with its attachments asked for again. */
  outsidePass(encode: (encoder: GPUCommandEncoder) => void): void;
}

export interface WgpuBuffer<K extends GpuBuffer['kind'] = GpuBuffer['kind']> extends GpuBuffer<K>, Tracked {
  gpu: GPUBuffer;
  size: number;
}

export interface WgpuGeometry extends GpuGeometry {
  readonly buffers: readonly WgpuBuffer[];
  readonly indexBuffer: WgpuBuffer;
  readonly layouts: readonly GPUVertexBufferLayout[];
  /** The layouts as a pipeline key. */
  readonly layoutKey: string;
  /** Every location the layouts feed. */
  readonly locations: ReadonlySet<number>;
}

export interface WgpuTexture extends GpuTexture, Tracked {
  readonly id: number;
  readonly format: GpuTextureFormat;
  gpu: GPUTexture;
  view: GPUTextureView;
  width: number;
  height: number;
  mipLevels: number;
  /** Whether `view` reads every level; until `generateMipmaps` fills them with level 0's image it reads level 0 alone. */
  mipmapped: boolean;
  pendingMipWrites?: Set<Promise<boolean | undefined>>;
  sampling: GpuSampling;
  /** Advanced whenever `gpu` is replaced, so a bind group made over the old one is not reused. */
  version: number;
  /** Set once freed: a program still holding it samples the dummy, as a destroyed texture would void the submit. */
  deleted: boolean;
  /** Whether a target draws into it, which fixes its size. */
  attachment: boolean;
}

const align4 = (n: number) => Math.ceil(n / 4) * 4;

function bufferUsage(kind: GpuBuffer['kind']): number {
  return (kind === 'vertex' ? BufferUsage.VERTEX : BufferUsage.INDEX) | BufferUsage.COPY_DST;
}

function allocate(host: ResourceHost, kind: GpuBuffer['kind'], bytes: number): GPUBuffer {
  return host.device.createBuffer({ size: Math.max(4, align4(bytes)), usage: bufferUsage(kind) });
}

/** Write `bytes` at `offset`, padded to the 4-byte multiple a queue write takes. */
function writeBytes(host: ResourceHost, buffer: GPUBuffer, offset: number, bytes: Uint8Array): void {
  if (bytes.byteLength === 0) return;
  const data = bytes.byteLength % 4 === 0 ? bytes : padded(bytes);
  host.device.queue.writeBuffer(buffer, offset, data, 0, data.length);
}

function padded(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(align4(bytes.byteLength));
  out.set(bytes);
  return out;
}

export function createBuffer<K extends GpuBuffer['kind']>(
  host: ResourceHost, kind: K, init: number | ArrayBufferView, _usage: GpuBufferUsage,
): WgpuBuffer<K> {
  checkIndices(kind, init);
  const size = typeof init === 'number' ? init : init.byteLength;
  const buffer: WgpuBuffer<K> = { kind, gpu: allocate(host, kind, size), size, usedIn: -1 };
  if (typeof init !== 'number') writeBytes(host, buffer.gpu, 0, bytesOf(init));
  return buffer;
}

export function resizeBuffer(host: ResourceHost, buffer: WgpuBuffer, init: number | ArrayBufferView): void {
  checkIndices(buffer.kind, init);
  host.retire(buffer.gpu, buffer.usedIn);
  buffer.size = typeof init === 'number' ? init : init.byteLength;
  buffer.gpu = allocate(host, buffer.kind, buffer.size);
  buffer.usedIn = -1;
  if (typeof init !== 'number') writeBytes(host, buffer.gpu, 0, bytesOf(init));
}

export function writeBuffer(
  host: ResourceHost, buffer: WgpuBuffer, dstByteOffset: number, data: ArrayBufferView, srcOffset?: number, length?: number,
): void {
  const bytes = bytesOf(data, srcOffset, length);
  const end = dstByteOffset + bytes.byteLength;
  checkBufferWrite(dstByteOffset, end, buffer.size);
  checkIndices(buffer.kind, data, srcOffset, length);
  if (dstByteOffset % 4 !== 0 || (bytes.byteLength % 4 !== 0 && end < buffer.size)) {
    throw new Error(`weasel: a WebGPU buffer write starts and ends on a multiple of 4 bytes, or at the buffer's end; this one covers ${dstByteOffset}–${end}`);
  }
  host.beforeWrite(buffer);
  writeBytes(host, buffer.gpu, dstByteOffset, bytes);
}

const FORMATS: readonly GPUVertexFormat[] = ['float32', 'float32x2', 'float32x3', 'float32x4'];

export function createGeometry(desc: GpuGeometryDesc): WgpuGeometry {
  const locations = new Set<number>();
  const layouts = desc.vertexBuffers.map(({ stride, attributes, step }): GPUVertexBufferLayout => {
    for (const a of attributes) locations.add(a.location);
    return {
      arrayStride: stride || packedStride(attributes),
      stepMode: step ?? 'vertex',
      attributes: attributes.map((a) => ({ shaderLocation: a.location, offset: a.offset, format: FORMATS[a.components - 1] })),
    };
  });
  const layoutKey = layouts.map((l) => `${l.arrayStride}${l.stepMode === 'instance' ? 'i' : ''}:${[...l.attributes].map((a) => `${a.shaderLocation}@${a.offset}${a.format}`).join(',')}`).join(';');
  return {
    kind: 'geometry', indexFormat: desc.indexFormat,
    buffers: desc.vertexBuffers.map((b) => b.buffer as WgpuBuffer),
    indexBuffer: desc.indexBuffer as WgpuBuffer, layouts, layoutKey, locations,
  };
}

const GPU_FORMATS: Readonly<Record<GpuTextureFormat, GPUTextureFormat>> = { rgba8: 'rgba8unorm', r8: 'r8unorm' };

/** Every texture can be drawn into, for its mipmaps and for a copy of an image. */
export const TEXTURE_USAGE = TextureUsage.TEXTURE_BINDING | TextureUsage.COPY_DST | TextureUsage.COPY_SRC
  | TextureUsage.RENDER_ATTACHMENT;

let nextTextureId = 1;

export function textureExtent(device: GPUDevice, width: number, height: number): [number, number] {
  const limit = device.limits.maxTextureDimension2D;
  if (width > limit || height > limit) {
    throw new RangeError(`weasel: texture size ${width}×${height} exceeds the WebGPU limit of ${limit}`);
  }
  return [Math.max(1, width), Math.max(1, height)];
}

export function gpuTexture(device: GPUDevice, format: GpuTextureFormat, width: number, height: number, mipLevels = 1): GPUTexture {
  return device.createTexture({
    label: `${format} ${width}x${height}`,
    size: textureExtent(device, width, height), format: GPU_FORMATS[format], usage: TEXTURE_USAGE, mipLevelCount: mipLevels,
  });
}

export function createTexture(
  host: ResourceHost, format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData,
): WgpuTexture {
  const { width, height } = textureSize(data);
  const gpu = createFilledTexture(host, format, width, height, 1, normalizedTextureData(format, data));
  return {
    kind: 'texture', id: nextTextureId++, format, gpu, view: gpu.createView(), width, height, mipLevels: 1,
    mipmapped: false, sampling: { ...sampling }, version: 0, usedIn: -1, deleted: false, attachment: false,
  };
}

/** A new GPU texture holding `data`, destroyed at once if the upload throws (a tainted image), since nothing holds it. */
function createFilledTexture(
  host: ResourceHost, format: GpuTextureFormat, width: number, height: number, levels: number, data: GpuTextureData,
): GPUTexture {
  const gpu = gpuTexture(host.device, format, width, height, levels);
  try {
    upload(host, gpu, format, width, height, data);
  } catch (err) {
    gpu.destroy();
    throw err;
  }
  return gpu;
}

/** Point `texture` at a new GPU texture, retiring the old one. */
export function replaceTexture(host: ResourceHost, texture: WgpuTexture, gpu: GPUTexture, width: number, height: number, mipLevels: number): void {
  host.retire(texture.gpu, texture.usedIn);
  texture.pendingMipWrites = undefined;
  texture.gpu = gpu;
  texture.view = gpu.createView({ mipLevelCount: 1 });
  texture.mipmapped = false;
  texture.width = width;
  texture.height = height;
  texture.mipLevels = mipLevels;
  texture.version++;
  texture.usedIn = -1;
}

function upload(host: ResourceHost, gpu: GPUTexture, format: GpuTextureFormat, width: number, height: number,
  data: GpuTextureData): void {
  if ('source' in data) {
    copyImage(host.device.queue, gpu, data, width, height);
  } else if (data.data) {
    writeRegion(host, gpu, format, 0, 0, width, height, data.data);
  }
}

function copyImage(queue: GPUQueue, texture: GPUTexture, data: Extract<GpuTextureData, { source: unknown }>,
  width: number, height: number): void {
  const { source, premultiply } = data;
  const image = typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement ? source : null;
  const destination = { texture, premultipliedAlpha: premultiply };
  const size = [width, height];
  const rasterize = () => rasterizeImageElement(image!, { width, height });
  if (image && isVectorImageSrc(image.currentSrc || image.src)) {
    queue.copyExternalImageToTexture({ source: rasterize() }, destination, size);
    return;
  }
  try {
    queue.copyExternalImageToTexture({ source }, destination, size);
  } catch (error) {
    if (!image || !(error instanceof DOMException) || error.name !== 'OperationError') throw error;
    queue.copyExternalImageToTexture({ source: rasterize() }, destination, size);
  }
}

function writeRegion(host: ResourceHost, gpu: GPUTexture, format: GpuTextureFormat, x: number, y: number, width: number,
  height: number, data: ArrayBufferView): void {
  if (width === 0 || height === 0) return;
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  host.device.queue.writeTexture(
    { texture: gpu, origin: [x, y] }, bytes,
    { bytesPerRow: width * TEXEL_BYTES[format], rowsPerImage: height }, [width, height],
  );
}

/** Sample level 0 after a write. An unanswered draw drops the chain provisionally until every such draw is refused. */
export function dropMips(texture: WgpuTexture, answer?: Promise<boolean | undefined>): void {
  if (answer === undefined) {
    texture.pendingMipWrites = undefined;
  } else if (texture.mipmapped || texture.pendingMipWrites) {
    const pending = texture.pendingMipWrites ??= new Set();
    if (!pending.has(answer)) {
      pending.add(answer);
      void answer.then((refused) => {
        if (texture.deleted || texture.pendingMipWrites !== pending) return;
        if (refused !== true) texture.pendingMipWrites = undefined;
        else {
          pending.delete(answer);
          if (pending.size === 0) sampleMips(texture);
        }
      }, () => {
        if (texture.pendingMipWrites === pending) texture.pendingMipWrites = undefined;
      });
    }
  }
  if (!texture.mipmapped) return;
  texture.view = texture.gpu.createView({ mipLevelCount: 1 });
  texture.mipmapped = false;
  texture.version++;
}

/** Sample every level, once `generateMipmaps` has filled them. */
export function sampleMips(texture: WgpuTexture): void {
  texture.pendingMipWrites = undefined;
  if (texture.mipmapped) return;
  texture.view = texture.gpu.createView();
  texture.mipmapped = true;
  texture.version++;
}

/** Replace `texture`'s image; one that throws (a tainted image) leaves the texture as it was. */
export function writeTexture(host: ResourceHost, texture: WgpuTexture, data: GpuTextureData): void {
  const { width, height } = textureSize(data);
  checkAttachmentWrite(texture, width, height);
  const source = normalizedTextureData(texture.format, data);
  const resized = width !== texture.width || height !== texture.height;
  // GL's texImage2D of null leaves the texture empty, and a fresh one is.
  const empty = !('source' in data) && data.data === null;
  if (!resized && !empty) {
    host.beforeWrite(texture);
    upload(host, texture.gpu, texture.format, width, height, source);
    dropMips(texture);
    return;
  }
  const levels = resized ? 1 : texture.mipLevels;
  const gpu = createFilledTexture(host, texture.format, width, height, levels, source);
  const swap = () => replaceTexture(host, texture, gpu, width, height, levels);
  // An open pass drawing into it holds the old texture's view until it resumes.
  if (texture.usedIn === host.serial) host.outsidePass(swap);
  else swap();
}

export function writeSubTexture(host: ResourceHost, texture: WgpuTexture, x: number, y: number, width: number,
  height: number, data: ArrayBufferView): void {
  const bytes = checkTextureWrite(texture, texture.format, x, y, width, height, data);
  if (width === 0 || height === 0) return;
  host.beforeWrite(texture);
  dropMips(texture);
  writeRegion(host, texture.gpu, texture.format, x, y, width, height, bytes);
}

/** A sampler for each sampling, made once. Without mipmaps a sampler reads
 *  level 0 alone, and a LOD clamped just above 0 still picks the min filter
 *  where GL would. */
export const WEBGPU_MAX_ANISOTROPY = 16;

function anisotropyOf(s: GpuSampling): number {
  return s.min === 'linear' && s.mag === 'linear' && s.mipmap
    ? Math.max(1, Math.min(WEBGPU_MAX_ANISOTROPY, Math.floor(s.anisotropy ?? 1))) : 1;
}

export class Samplers {
  private readonly made = new Map<string, GPUSampler>();

  constructor(private readonly device: GPUDevice) {}

  get(s: GpuSampling): GPUSampler {
    const key = samplingKey(s);
    let sampler = this.made.get(key);
    if (!sampler) {
      const address = (w: GpuSampling['wrapS']): GPUAddressMode => (w === 'repeat' ? 'repeat' : 'clamp-to-edge');
      sampler = this.device.createSampler({
        magFilter: s.mag, minFilter: s.min, mipmapFilter: s.mipmap ? 'linear' : 'nearest',
        addressModeU: address(s.wrapS), addressModeV: address(s.wrapT),
        lodMaxClamp: s.mipmap ? 32 : 0.25,
        maxAnisotropy: anisotropyOf(s),
      });
      this.made.set(key, sampler);
    }
    return sampler;
  }
}

export function samplingKey(s: GpuSampling): string {
  return `${s.min}${s.mag}${s.mipmap ? 'm' : ''}${s.wrapS}${s.wrapT}:${anisotropyOf(s)}`;
}
