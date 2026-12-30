import { allocateBuffers } from '../gpu/allocateBuffers';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { POSITION_ATTRIBUTE_LOCATION, type ShaderProgram } from '../shaders/ShaderProgram';
import type { GpuBuffer, GpuDevice, GpuGeometry, GpuVertexBufferLayout } from '../gpu/types';

export interface GLMeshHandle {
  readonly geometry: GpuGeometry;
  /** The positions, two floats a vertex at `POSITION_ATTRIBUTE_LOCATION`, and
   *  the indices: what a draw adding an attribute of its own builds on. */
  readonly vertices: GpuBuffer<'vertex'>;
  readonly indices: GpuBuffer<'index'>;
  /** The buffer of the {@link MeshAttribute} it was uploaded with. */
  readonly extra?: GpuBuffer<'vertex'>;
  readonly indexCount: number;
  readonly requiresStencil: boolean;
  readonly anchorA?: Uint32Array;
  readonly anchorB?: Uint32Array;
  readonly anchorT?: Float32Array;
}

const positionVariants = new WeakMap<GpuGeometry, Map<number, GpuGeometry>>();

export function meshGeometryFor(gpu: GpuDevice, handle: GLMeshHandle, program: Pick<ShaderProgram, 'attribute'>): GpuGeometry {
  const location = program.attribute('a_position') ?? POSITION_ATTRIBUTE_LOCATION;
  if (location === POSITION_ATTRIBUTE_LOCATION) return handle.geometry;
  let variants = positionVariants.get(handle.geometry);
  const existing = variants?.get(location);
  if (existing) return existing;
  const geometry = gpu.createGeometry({
    vertexBuffers: [
      { buffer: handle.vertices, stride: 0, attributes: [{ location, components: 2, offset: 0 }] },
    ],
    indexBuffer: handle.indices,
    indexFormat: 'uint32',
  });
  if (!variants) {
    variants = new Map();
    positionVariants.set(handle.geometry, variants);
  }
  variants.set(location, geometry);
  return geometry;
}

/** A per-vertex attribute a mesh's geometry also carries, for the one
 *  program that draws that mesh. */
export interface MeshAttribute {
  readonly location: number;
  readonly size: 1 | 2 | 3 | 4;
  readonly data: Float32Array;
}

/** Resources to release when a Mesh is reclaimed by GC. */
interface MeshResources {
  geometry: GpuGeometry;
  vbo: GpuBuffer<'vertex'>;
  ibo: GpuBuffer<'index'>;
  extra?: GpuBuffer<'vertex'>;
}

/**
 * Caches GPU buffers and geometry per `Mesh` identity. Upload happens lazily
 * on first `handleFor(mesh)` call.
 *
 * **GC-aware cleanup (deferred-delete queue):** we register each Mesh with a
 * `FinalizationRegistry`; when the Mesh is reclaimed, the finalizer pushes
 * its GPU resources onto an internal queue. The renderer
 * drains this queue at the start of each `render()` call (via
 * `drainPendingDeletes()`), when no draw is mid-flight. Finalizer timing is non-deterministic; resources may live
 * for a frame or two beyond their Mesh.
 *
 * The cache is context-bound; if the context is lost and re-created, the
 * renderer should construct a new GLMeshCache.
 */
export class GLMeshCache {
  private map = new WeakMap<Mesh, PersistentUpload>();
  /** Meshes this context has drawn at least once; see `uploadRecurring`. */
  private seen = new WeakSet<Mesh>();
  /** The meshes `uploadRecurring` first saw this frame, each with the transient upload it took. */
  private readonly sightedThisFrame = new Map<Mesh, { handle: GLMeshHandle; attribute?: MeshAttribute }>();
  private finalizer: FinalizationRegistry<MeshResources>;
  /** Every persistent upload not yet freed, so `dispose` can reach them. */
  private readonly persistent = new Set<MeshResources>();
  private readonly pendingDeletes: MeshResources[] = [];
  /** Transient resources allocated this frame; freed at end of render(). */
  private readonly transientThisFrame: MeshResources[] = [];

  constructor(
    private readonly gpu: GpuDevice,
  ) {
    this.finalizer = this.watchCollections();
  }

  private watchCollections(): FinalizationRegistry<MeshResources> {
    return new FinalizationRegistry<MeshResources>((resources) => {
      // Defer the actual delete until the renderer's next render(): GC can
      // fire mid-draw inside dispatch().
      if (!this.persistent.delete(resources)) return;
      this.pendingDeletes.push(resources);
    });
  }

  /** The persistent handle for `mesh` carrying `attribute`. A hit must match the
   *  attribute too: one asked for with another attribute replaces it, and the
   *  replaced resources are freed at the end of the frame, after any draw this
   *  frame already made with them. */
  handleFor(mesh: Mesh, attribute?: MeshAttribute): GLMeshHandle {
    const cached = this.map.get(mesh);
    if (cached && sameAttribute(cached.attribute, attribute)) return cached.handle;
    // Uploaded before the old entry is retired: if this throws, the old entry and its resources stay intact.
    const { handle, resources } = this.upload(mesh, attribute);
    if (cached && this.persistent.delete(cached.resources)) {
      this.finalizer.unregister(mesh);
      this.transientThisFrame.push(cached.resources);
    }
    this.map.set(mesh, { handle, resources, attribute });
    this.persistent.add(resources);
    this.finalizer.register(mesh, resources, mesh);
    return handle;
  }

  /**
   * Upload a Mesh that the caller knows is single-use. Returns a handle backed
   * by fresh GL resources that the renderer frees at the end of the current
   * frame via `freeTransient()`, so transient meshes never wait on GC.
   */
  uploadTransient(mesh: Mesh, attribute?: MeshAttribute): GLMeshHandle {
    const { handle, resources } = this.upload(mesh, attribute);
    this.transientThisFrame.push(resources);
    return handle;
  }

  /**
   * Upload a Mesh that may or may not recur across frames. Its first frame in
   * *this* context takes `uploadTransient`, which a repeat within that frame
   * shares; a sight in any later frame takes the persistent handle. One transient upload to find out is cheaper than
   * stranding a persistent VAO on a mesh that never returns, whose release
   * would wait on GC. The transient upload does not populate the persistent
   * map, so steady-state reuse begins on the third frame.
   */
  uploadRecurring(mesh: Mesh, attribute?: MeshAttribute): GLMeshHandle {
    const sighted = this.sightedThisFrame.get(mesh);
    if (sighted) {
      return sameAttribute(sighted.attribute, attribute) ? sighted.handle : this.uploadTransient(mesh, attribute);
    }
    if (this.seen.has(mesh)) return this.handleFor(mesh, attribute);
    const handle = this.uploadTransient(mesh, attribute);
    this.seen.add(mesh);
    this.sightedThisFrame.set(mesh, { handle, attribute });
    return handle;
  }

  /**
   * Free all transient resources allocated since the last call. Called by
   * the renderer at the end of each `render()`. Safe under context loss.
   */
  freeTransient(): void {
    this.sightedThisFrame.clear();
    if (this.transientThisFrame.length === 0) return;
    const gpu = this.gpu;
    if (gpu.isContextLost()) {
      this.transientThisFrame.length = 0;
      return;
    }
    for (const r of this.transientThisFrame) release(gpu, r);
    this.transientThisFrame.length = 0;
  }

  /** @internal — for tests asserting the transient-list size. */
  _transientCount(): number {
    return this.transientThisFrame.length;
  }

  /**
   * Free GL resources whose Mesh has been GC'd since the last drain.
   * Called by the renderer at the top of each `render()`, before any draws.
   */
  drainPendingDeletes(): void {
    if (this.pendingDeletes.length === 0) return;
    const gpu = this.gpu;
    if (gpu.isContextLost()) {
      this.pendingDeletes.length = 0;
      return;
    }
    for (const r of this.pendingDeletes) release(gpu, r);
    this.pendingDeletes.length = 0;
  }

  /**
   * Free every GL resource this cache holds — persistent, pending and
   * transient — and forget every mesh it uploaded, so a later lookup uploads
   * afresh and a later `dispose` frees that too. Idempotent. Unlike the
   * other paths this does not wait on GC, which is what lets a renderer on a
   * context it does not own give back everything it uploaded.
   */
  dispose(): void {
    this.freeTransient();
    for (const r of this.persistent) this.pendingDeletes.push(r);
    this.persistent.clear();
    // A registry that is dropped drops its registrations, which would hold every live mesh's resource record.
    this.finalizer = this.watchCollections();
    this.map = new WeakMap();
    this.seen = new WeakSet();
    this.drainPendingDeletes();
  }

  /** @internal — for tests asserting the queue size. */
  _pendingDeleteCount(): number {
    return this.pendingDeletes.length;
  }

  /** @internal — for tests that need to simulate the finalizer firing. */
  _enqueueDeleteForTest(resources: MeshResources): void {
    this.pendingDeletes.push(resources);
  }

  private upload(mesh: Mesh, attribute?: MeshAttribute): { handle: GLMeshHandle; resources: MeshResources } {
    const gpu = this.gpu;
    return allocateBuffers(gpu, (allocate) => {
      const vbo = allocate('vertex', mesh.vertices, 'static');
      const extra = attribute ? allocate('vertex', attribute.data, 'static') : undefined;
      const ibo = allocate('index', mesh.indices, 'static');
      const vertexBuffers: GpuVertexBufferLayout[] = [
        { buffer: vbo, stride: 0, attributes: [{ location: POSITION_ATTRIBUTE_LOCATION, components: 2, offset: 0 }] },
      ];
      if (attribute && extra) {
        vertexBuffers.push({ buffer: extra, stride: 0, attributes: [{ location: attribute.location, components: attribute.size, offset: 0 }] });
      }
      const geometry = gpu.createGeometry({
        vertexBuffers,
        indexBuffer: ibo,
        indexFormat: 'uint32',
      });
      return {
        handle: {
          geometry,
          vertices: vbo,
          indices: ibo,
          extra,
          indexCount: mesh.indices.length,
          requiresStencil: mesh.requiresStencil ?? false,
          anchorA: mesh.anchorA,
          anchorB: mesh.anchorB,
          anchorT: mesh.anchorT,
        },
        resources: { geometry, vbo, ibo, ...(extra ? { extra } : {}) },
      };
    });
  }
}

interface PersistentUpload {
  readonly handle: GLMeshHandle;
  readonly resources: MeshResources;
  readonly attribute?: MeshAttribute;
}

function sameAttribute(a: MeshAttribute | undefined, b: MeshAttribute | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.location === b.location && a.size === b.size && a.data === b.data;
}

function release(gpu: GpuDevice, r: MeshResources): void {
  const variants = positionVariants.get(r.geometry);
  if (variants) {
    for (const geometry of variants.values()) gpu.deleteGeometry(geometry);
    positionVariants.delete(r.geometry);
  }
  gpu.deleteGeometry(r.geometry);
  gpu.deleteBuffer(r.vbo);
  gpu.deleteBuffer(r.ibo);
  if (r.extra) gpu.deleteBuffer(r.extra);
}
