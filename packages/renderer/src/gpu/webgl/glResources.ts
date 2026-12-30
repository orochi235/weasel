/** Buffers, geometry and textures on a WebGL2 context. */
import type {
  GpuBuffer, GpuBufferUsage, GpuGeometry, GpuGeometryDesc, GpuIndexFormat, GpuSampling, GpuTexture,
  GpuTextureData, GpuTextureFormat,
} from '../types';
import type { GlCache } from './glCache';
import { withFlagHonoringSource } from './bitmapCanvas';
import { packedStride } from '../vertexLayout';
import { fullMipLevels, textureSize } from '../textureSize';
import { bytesOf, checkBufferWrite, checkIndices } from '../bufferWrite';
import { mergeSampling } from '../samplingMerge';
import { checkAttachmentWrite, checkTextureWrite, normalizedTextureData } from '../textureWrite';

export interface GlBuffer<K extends GpuBuffer['kind'] = GpuBuffer['kind']> extends GpuBuffer<K> {
  readonly handle: WebGLBuffer;
  size: number;
  /** The geometry this index buffer was last bound into, which holds it as
   *  its element binding: a write binds that, not some other. */
}

export interface GlGeometry extends GpuGeometry {
  readonly vao: WebGLVertexArrayObject;
}

/** A texture's storage. `rgb8` has no alpha: blending and sampling read it as 1 whatever is written. */
export type GlStorage = GpuTextureFormat | 'rgb8';

export interface GlTexture extends GpuTexture {
  readonly handle: WebGLTexture;
  readonly format: GpuTextureFormat;
  /** What level 0 is stored as, which every upload is sent in: `rgb8` for an opaque target's color, whose `format`
   *  is `rgba8`, so callers still write it four bytes a texel. */
  readonly storage: GlStorage;
  /** The sampling last set, so an unchanged one is not sent again. */
  sampling: GpuSampling;
  deleted: boolean;
  /** Its size as the layer reports it, which whole and partial writes are checked against: a zero-area target's own
   *  size for its attachments. */
  width: number;
  height: number;
  /** Level 0's allocated size: `width × height`, except an attachment of a zero-area target, padded to at least 1
   *  so its framebuffer is complete. Allocation, mip levels and byte counts read this. */
  storageWidth: number;
  storageHeight: number;
  /** Whether levels past 0 hold mipmaps of level 0's image; until they do, sampling reads level 0 alone. */
  mipmapped: boolean;
  /** The levels it holds storage for: 1 until mipmaps are first generated, then the full chain until a resize. */
  mipLevels: number;
  /** Whether a target draws into it, which fixes its size. */
  attachment: boolean;
}

function usageOf(gl: WebGL2RenderingContext, usage: GpuBufferUsage): number {
  return usage === 'static' ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW;
}

function writingBuffer(
  gl: WebGL2RenderingContext, cache: GlCache, buffer: GlBuffer, write: (target: number) => void,
): void {
  if (buffer.kind === 'index') {
    cache.withIndexBuffer(buffer.handle, () => write(gl.ELEMENT_ARRAY_BUFFER));
    return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer.handle);
  write(gl.ARRAY_BUFFER);
}

export function createBuffer<K extends GpuBuffer['kind']>(
  gl: WebGL2RenderingContext, cache: GlCache, kind: K, init: number | ArrayBufferView,
  usage: GpuBufferUsage,
): GlBuffer<K> {
  checkIndices(kind, init);
  const handle = gl.createBuffer();
  if (!handle) throw new Error(`createBuffer (${kind}) returned null`);
  const buffer: GlBuffer<K> = { kind, handle, size: 0 };
  sendBuffer(gl, cache, buffer, init, usage);
  return buffer;
}

export function resizeBuffer(
  gl: WebGL2RenderingContext, cache: GlCache, buffer: GlBuffer, init: number | ArrayBufferView, usage: GpuBufferUsage,
): void {
  checkIndices(buffer.kind, init);
  sendBuffer(gl, cache, buffer, init, usage);
}

function sendBuffer(
  gl: WebGL2RenderingContext, cache: GlCache, buffer: GlBuffer, init: number | ArrayBufferView, usage: GpuBufferUsage,
): void {
  writingBuffer(gl, cache, buffer, (target) => gl.bufferData(target, init as ArrayBufferView, usageOf(gl, usage)));
  buffer.size = typeof init === 'number' ? init : init.byteLength;
}

export function writeBuffer(
  gl: WebGL2RenderingContext, cache: GlCache, buffer: GlBuffer, dstByteOffset: number, data: ArrayBufferView,
  srcOffset?: number, length?: number,
): void {
  checkBufferWrite(dstByteOffset, dstByteOffset + bytesOf(data, srcOffset, length).byteLength, buffer.size);
  checkIndices(buffer.kind, data, srcOffset, length);
  // GL reads a zero length as the rest of the array.
  if (length === 0) return;
  writingBuffer(gl, cache, buffer, (target) => {
    if (srcOffset === undefined && length === undefined) gl.bufferSubData(target, dstByteOffset, data);
    else gl.bufferSubData(target, dstByteOffset, data, srcOffset ?? 0, length);
  });
}

export function createGeometry(gl: WebGL2RenderingContext, cache: GlCache, desc: GpuGeometryDesc): GlGeometry {
  const vao = gl.createVertexArray();
  if (!vao) throw new Error('createVertexArray returned null');
  cache.bindVertexArray(vao);
  for (const { buffer, stride, attributes, step } of desc.vertexBuffers) {
    gl.bindBuffer(gl.ARRAY_BUFFER, (buffer as GlBuffer).handle);
    const bytes = stride || packedStride(attributes);
    for (const a of attributes) {
      gl.enableVertexAttribArray(a.location);
      gl.vertexAttribPointer(a.location, a.components, gl.FLOAT, false, bytes, a.offset);
      if (step === 'instance') gl.vertexAttribDivisor(a.location, 1);
    }
  }
  const indexBuffer = desc.indexBuffer as GlBuffer;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer.handle);
  cache.bindVertexArray(null);
  return { kind: 'geometry', indexFormat: desc.indexFormat, vao };
}

export function deleteGeometry(gl: WebGL2RenderingContext, cache: GlCache, geometry: GlGeometry): void {
  cache.forgetVertexArray(geometry.vao);
  gl.deleteVertexArray(geometry.vao);
}

export function indexType(gl: WebGL2RenderingContext, format: GpuIndexFormat): number {
  return format === 'uint16' ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
}

function filterOf(gl: WebGL2RenderingContext, filter: GpuSampling['min'], mipmap = false): number {
  if (mipmap) return filter === 'nearest' ? gl.NEAREST_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_LINEAR;
  return filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
}

function wrapOf(gl: WebGL2RenderingContext, wrap: GpuSampling['wrapS']): number {
  return wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
}

/** Set every unpack parameter an upload reads, which another user of the context may have left set. */
function resetUnpack(gl: WebGL2RenderingContext): void {
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
}

/** The internal format, transfer format and row alignment of texels sent into `storage`. */
function transferOf(gl: WebGL2RenderingContext, storage: GlStorage): { internal: number; texels: number; alignment: number } {
  switch (storage) {
    case 'r8': return { internal: gl.R8, texels: gl.RED, alignment: 1 };
    case 'rgb8': return { internal: gl.RGB8, texels: gl.RGB, alignment: 1 };
    case 'rgba8': return { internal: gl.RGBA, texels: gl.RGBA, alignment: 4 };
  }
}

/** The first `count` texels of `bytes`, packed in their format, as `storage` holds them. */
function storedBytes(storage: GlStorage, bytes: ArrayBufferView, count: number): ArrayBufferView {
  if (storage !== 'rgb8') return bytes;
  const rgba = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = rgba[i * 4];
    out[i * 3 + 1] = rgba[i * 4 + 1];
    out[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return out;
}

/** Send a whole image, raw texels already bytes by `normalizedTextureData`: `UNSIGNED_BYTE` refuses a wider view. */
function upload(gl: WebGL2RenderingContext, storage: GlStorage, data: GpuTextureData): void {
  resetUnpack(gl);
  const { internal, texels, alignment } = transferOf(gl, storage);
  if ('source' in data) {
    const { premultiply } = data;
    const send = (source: TexImageSource) => gl.texImage2D(gl.TEXTURE_2D, 0, internal, texels, gl.UNSIGNED_BYTE, source);
    if (premultiply) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try {
      if (data.bitmapAlpha === (premultiply ? 'premultiplied' : 'straight')) send(data.source);
      else withFlagHonoringSource(data.source, send,
        (width, height) => gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, texels, gl.UNSIGNED_BYTE, null),
        (tile, x, y) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, texels, gl.UNSIGNED_BYTE, tile));
    } finally {
      // Put back even on a throw: it would premultiply every later upload too.
      if (premultiply) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    return;
  }
  const { width, height } = data;
  const bytes = data.data && storedBytes(storage, data.data, width * height);
  if (alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
  gl.texImage2D(gl.TEXTURE_2D, 0, storage === 'rgba8' && !bytes ? gl.RGBA8 : internal, width, height, 0, texels, gl.UNSIGNED_BYTE, bytes);
  if (alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
}

function applySampling(gl: WebGL2RenderingContext, cache: GlCache, sampling: GpuSampling, was?: GpuSampling): void {
  const { min, mipmap } = sampling;
  if (!was || min !== was.min || (mipmap ?? false) !== (was.mipmap ?? false)) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterOf(gl, min, mipmap));
  }
  if (sampling.mag !== was?.mag) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterOf(gl, sampling.mag));
  }
  if (sampling.wrapS !== was?.wrapS) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapOf(gl, sampling.wrapS));
  }
  if (sampling.wrapT !== was?.wrapT) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapOf(gl, sampling.wrapT));
  }
  const anisotropy = sampling.anisotropy ?? 1;
  const previous = was?.anisotropy ?? 1;
  if (anisotropy !== previous && cache.anisotropy) {
    gl.texParameterf(gl.TEXTURE_2D, cache.anisotropy.parameter, Math.max(1, Math.min(anisotropy, cache.anisotropy.max)));
  }
}

/** Throw for an image past the context's texture limit, which GL drops with an error, leaving the texture as it was. */
function checkTextureSize(cache: GlCache, width: number, height: number): void {
  const limit = cache.maxTextureSize;
  if (limit === null || (width <= limit && height <= limit)) return;
  throw new RangeError(`weasel: texture size ${width}×${height} exceeds the WebGL limit of ${limit}`);
}

export function createTexture(
  gl: WebGL2RenderingContext, cache: GlCache, format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData,
  storage?: GlStorage,
): GlTexture;
export function createTexture(
  gl: WebGL2RenderingContext, cache: GlCache, format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData,
  storage: GlStorage, attachment: true,
): GlTexture | null;
export function createTexture(
  gl: WebGL2RenderingContext, cache: GlCache, format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData,
  storage: GlStorage = format, attachment = false,
): GlTexture | null {
  const source = normalizedTextureData(format, data);
  const size = textureSize(data);
  checkTextureSize(cache, size.width, size.height);
  const handle = gl.createTexture();
  if (!handle) {
    if (attachment && gl.isContextLost()) return null;
    throw new Error('createTexture returned null');
  }
  const texture: GlTexture = {
    kind: 'texture', handle, format, storage, sampling: { ...sampling }, deleted: false, ...size,
    storageWidth: size.width, storageHeight: size.height, mipmapped: false, mipLevels: 1, attachment,
  };
  try {
    cache.withTexture(handle, () => {
      upload(gl, storage, source);
      applySampling(gl, cache, sampling);
      // GL's default of 1000 leaves a mipmap filter reading levels nothing has filled, which samples black; WebGPU reads level 0.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);
    });
  } catch (err) {
    gl.deleteTexture(handle);
    throw err;
  }
  return texture;
}

/** Sample level 0 alone until mipmaps are generated again: a write leaves levels past 0 holding the old image. */
function dropMips(gl: WebGL2RenderingContext, texture: GlTexture): void {
  if (!texture.mipmapped) return;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);
  texture.mipmapped = false;
}

/** Sample `texture`'s level 0 alone, after something other than these functions wrote it: a blit into a target, or a pass drawing into one. */
export function dropTextureMips(gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture): void {
  if (texture.mipmapped) cache.withTexture(texture.handle, () => dropMips(gl, texture));
}

export function writeTexture(gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture, data: GpuTextureData): void {
  const { width, height } = textureSize(data);
  checkAttachmentWrite(texture, width, height);
  checkTextureSize(cache, width, height);
  const source = normalizedTextureData(texture.format, data);
  // A zero-area target's attachment has no texel to write, and an upload at its own size would shrink the padded
  // storage its framebuffer needs.
  if (texture.attachment && (width === 0 || height === 0)) return;
  cache.withTexture(texture.handle, () => {
    upload(gl, texture.storage, source);
    dropMips(gl, texture);
  });
  if (width !== texture.storageWidth || height !== texture.storageHeight) texture.mipLevels = 1;
  texture.width = texture.storageWidth = width;
  texture.height = texture.storageHeight = height;
}

export function writeSubTexture(
  gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture,
  x: number, y: number, width: number, height: number, data: ArrayBufferView,
): void {
  const bytes = checkTextureWrite(texture, texture.format, x, y, width, height, data);
  if (width === 0 || height === 0) return;
  cache.withTexture(texture.handle, () => {
    resetUnpack(gl);
    const { texels, alignment } = transferOf(gl, texture.storage);
    if (alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, texels, gl.UNSIGNED_BYTE, storedBytes(texture.storage, bytes, width * height));
    if (alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    dropMips(gl, texture);
  });
}

export function generateMipmaps(gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture): void {
  cache.withTexture(texture.handle, () => {
    if (!texture.mipmapped) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1000);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  texture.mipmapped = true;
  texture.mipLevels = fullMipLevels(texture.storageWidth, texture.storageHeight);
}

export function setSampling(
  gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture, sampling: Partial<GpuSampling>,
): void {
  const was = texture.sampling;
  const next = mergeSampling(was, sampling);
  if (next.min === was.min && next.mag === was.mag && (next.mipmap ?? false) === (was.mipmap ?? false)
      && next.wrapS === was.wrapS && next.wrapT === was.wrapT && (next.anisotropy ?? 1) === (was.anisotropy ?? 1)) return;
  cache.withTexture(texture.handle, () => applySampling(gl, cache, next, was));
  texture.sampling = next;
}

export function deleteTexture(gl: WebGL2RenderingContext, cache: GlCache, texture: GlTexture): void {
  cache.forgetTexture(texture.handle);
  texture.deleted = true;
  gl.deleteTexture(texture.handle);
}
