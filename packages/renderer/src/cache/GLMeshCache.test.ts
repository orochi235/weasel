import { describe, it, expect, beforeEach } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import { GLMeshCache, meshGeometryFor } from './GLMeshCache';

type QueuedResources = Parameters<GLMeshCache['_enqueueDeleteForTest']>[0];

const sampleMesh: Mesh = {
  vertices: new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
};

describe('GLMeshCache', () => {
  let recorder: ReturnType<typeof createGLRecorder>;
  let cache: GLMeshCache;

  beforeEach(() => {
    recorder = createGLRecorder();
    cache = new GLMeshCache(webglDevice(recorder.gl));
  });

  it('uploads VBO + IBO + VAO on first lookup', () => {
    cache.handleFor(sampleMesh);
    const names = recorder.calls.map((c) => c.name);
    expect(names).toContain('createBuffer');
    expect(names).toContain('createVertexArray');
    expect(names.filter((n) => n === 'bufferData').length).toBe(2); // one for VBO, one for IBO
    expect(names).toContain('vertexAttribPointer');
  });

  it('reuses and releases mesh geometry at a custom shader’s position location', () => {
    const gpu = webglDevice(recorder.gl);
    cache = new GLMeshCache(gpu);
    const handle = cache.handleFor(sampleMesh);
    const program = (location: number) => ({ attribute: () => location }) as ShaderProgram;
    expect(meshGeometryFor(gpu, handle, program(0))).toBe(handle.geometry);
    const relocated = meshGeometryFor(gpu, handle, program(2));
    expect(relocated).not.toBe(handle.geometry);
    expect(meshGeometryFor(gpu, handle, program(2))).toBe(relocated);
    expect(recorder.calls.filter((call) => call.name === 'vertexAttribPointer').map((call) => call.args[0]))
      .toEqual([0, 2]);
    cache.dispose();
    expect(recorder.calls.filter((call) => call.name === 'deleteVertexArray')).toHaveLength(2);
  });

  it('deletes every allocated buffer when creating the vertex array fails', () => {
    const gl = new Proxy(recorder.gl, {
      get(target, key) {
        if (key === 'createVertexArray') return () => null;
        return Reflect.get(target, key);
      },
    });
    const failing = new GLMeshCache(webglDevice(gl));
    expect(() => failing.handleFor(sampleMesh)).toThrow('createVertexArray returned null');
    const made = recorder.calls.filter((c) => c.name === 'createBuffer').map((c) => c.result);
    expect(made).toHaveLength(2);
    expect(recorder.calls.filter((c) => c.name === 'deleteBuffer').map((c) => c.args[0])).toEqual(made);
  });

  it('reuses the same handle on a second lookup with the same Mesh', () => {
    const a = cache.handleFor(sampleMesh);
    const b = cache.handleFor(sampleMesh);
    expect(a).toBe(b);
    // Only one set of create* calls.
    const createBufferCount = recorder.calls.filter((c) => c.name === 'createBuffer').length;
    expect(createBufferCount).toBe(2);
  });

  it('different Mesh objects upload separately', () => {
    cache.handleFor(sampleMesh);
    cache.handleFor({
      vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
      indices: new Uint32Array([0, 1, 2]),
    });
    const createBufferCount = recorder.calls.filter((c) => c.name === 'createBuffer').length;
    expect(createBufferCount).toBe(4);
  });

  describe('transient resources', () => {
    it('uploadTransient does not register the mesh in the WeakMap cache', () => {
      const mesh: Mesh = {
        vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
        indices: new Uint32Array([0, 1, 2]),
      };
      const a = cache.uploadTransient(mesh);
      const b = cache.uploadTransient(mesh);
      // Two separate handles — transient never caches.
      expect(a).not.toBe(b);
      expect(cache._transientCount()).toBe(2);
    });

    it('freeTransient deletes all transient resources and resets the list', () => {
      const mesh: Mesh = {
        vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
        indices: new Uint32Array([0, 1, 2]),
      };
      cache.uploadTransient(mesh);
      cache.uploadTransient(mesh);
      const before = recorder.calls.length;
      cache.freeTransient();
      const after = recorder.calls.slice(before).map((c) => c.name);
      const vaoDel = after.filter((n) => n === 'deleteVertexArray').length;
      const bufDel = after.filter((n) => n === 'deleteBuffer').length;
      expect(vaoDel).toBe(2);
      expect(bufDel).toBe(4);
      expect(cache._transientCount()).toBe(0);
    });

    it('uploadRecurring is transient in its first frame and persistent in a later one', () => {
      const mesh: Mesh = {
        vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
        indices: new Uint32Array([0, 1, 2]),
      };
      const first = cache.uploadRecurring(mesh);
      expect(cache._transientCount()).toBe(1);
      // A repeat within the frame shares its transient upload rather than promoting.
      expect(cache.uploadRecurring(mesh)).toBe(first);
      expect(cache._transientCount()).toBe(1);
      cache.freeTransient();

      const second = cache.uploadRecurring(mesh);
      expect(second).not.toBe(first);
      expect(cache._transientCount()).toBe(0);
      expect(cache.uploadRecurring(mesh)).toBe(second);
      expect(recorder.calls.filter((c) => c.name === 'createVertexArray').length).toBe(2);
    });

    it('uploadRecurring takes a mesh whose first upload failed as not yet seen', () => {
      const mesh: Mesh = { ...sampleMesh };
      let refuse = true;
      const gl = new Proxy(recorder.gl, {
        get: (target, key) => (key === 'createVertexArray' && refuse ? () => null : Reflect.get(target, key)),
      });
      const failing = new GLMeshCache(webglDevice(gl));
      expect(() => failing.uploadRecurring(mesh)).toThrow('createVertexArray returned null');
      refuse = false;
      failing.freeTransient();
      failing.uploadRecurring(mesh);
      expect(failing._transientCount()).toBe(1);
    });

    it('a second GLMeshCache pays its own first sight of the same mesh', () => {
      const mesh: Mesh = {
        vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
        indices: new Uint32Array([0, 1, 2]),
      };
      cache.uploadRecurring(mesh);
      cache.uploadRecurring(mesh);

      const otherRecorder = createGLRecorder();
      const other = new GLMeshCache(webglDevice(otherRecorder.gl));
      other.uploadRecurring(mesh);
      expect(other._transientCount()).toBe(1);
    });

    it('freeTransient is a no-op when nothing was uploaded transient', () => {
      const before = recorder.calls.length;
      cache.freeTransient();
      expect(recorder.calls.length).toBe(before);
    });
  });

  describe('deferred-delete queue', () => {
    it('starts with an empty pending queue', () => {
      expect(cache._pendingDeleteCount()).toBe(0);
    });

    it('drainPendingDeletes is a no-op when nothing is queued', () => {
      const before = recorder.calls.length;
      cache.drainPendingDeletes();
      // No new GL calls should have been made.
      expect(recorder.calls.length).toBe(before);
    });

    it('drainPendingDeletes calls deleteVertexArray + deleteBuffer x2 per queued resource', () => {
      // Simulate the finalizer firing for two meshes worth of resources.
      cache._enqueueDeleteForTest({
        geometry: { kind: 'geometry', indexFormat: 'uint32', vao: { __id: 'vao_x' }, indexBuffer: {} },
        vbo: { kind: 'vertex', handle: { __id: 'vbo_x' } },
        ibo: { kind: 'index', handle: { __id: 'ibo_x' } },
      } as unknown as QueuedResources);
      cache._enqueueDeleteForTest({
        geometry: { kind: 'geometry', indexFormat: 'uint32', vao: { __id: 'vao_y' }, indexBuffer: {} },
        vbo: { kind: 'vertex', handle: { __id: 'vbo_y' } },
        ibo: { kind: 'index', handle: { __id: 'ibo_y' } },
      } as unknown as QueuedResources);
      expect(cache._pendingDeleteCount()).toBe(2);

      cache.drainPendingDeletes();

      const names = recorder.calls.map((c) => c.name);
      const vaoDeletes = names.filter((n) => n === 'deleteVertexArray').length;
      const bufDeletes = names.filter((n) => n === 'deleteBuffer').length;
      expect(vaoDeletes).toBe(2);
      expect(bufDeletes).toBe(4); // two VBOs + two IBOs
      expect(cache._pendingDeleteCount()).toBe(0);
    });

    it('skips the actual delete calls when GL context is lost', () => {
      // Use a minimal proxy that reports context-lost = true and records
      // delete calls separately from the shared recorder.
      const deleteLog: string[] = [];
      const lostGl = new Proxy(
        {},
        {
          get(_, prop: string | symbol) {
            if (prop === 'isContextLost') return () => true;
            if (prop === 'deleteVertexArray' || prop === 'deleteBuffer') {
              return (...args: unknown[]) => {
                deleteLog.push(`${String(prop)}(${args.length})`);
              };
            }
            return () => undefined;
          },
        },
      ) as unknown as WebGL2RenderingContext;
      const lostCache = new GLMeshCache(webglDevice(lostGl));
      lostCache._enqueueDeleteForTest({
        geometry: { kind: 'geometry', indexFormat: 'uint32', vao: { __id: 'vao_x' }, indexBuffer: {} },
        vbo: { kind: 'vertex', handle: { __id: 'vbo_x' } },
        ibo: { kind: 'index', handle: { __id: 'ibo_x' } },
      } as unknown as QueuedResources);
      lostCache.drainPendingDeletes();
      expect(deleteLog).toEqual([]);
      // The queue should still be drained so we don't keep retrying.
      expect(lostCache._pendingDeleteCount()).toBe(0);
    });
  });

  it('dispose() frees persistent and transient uploads without waiting on GC', () => {
    const a = cache.handleFor(sampleMesh);
    const t = cache.uploadTransient({ vertices: new Float32Array([0, 0, 1, 0, 1, 1]), indices: new Uint32Array([0, 1, 2]) });
    recorder.reset();
    cache.dispose();
    cache.dispose();
    const deletedVaos = recorder.calls.filter((c) => c.name === 'deleteVertexArray').map((c) => c.args[0]);
    expect(deletedVaos).toHaveLength(2);
    const vaoOf = (h: typeof a) => (h.geometry as unknown as { vao: unknown }).vao;
    expect(deletedVaos).toEqual(expect.arrayContaining([vaoOf(a), vaoOf(t)]));
    expect(recorder.calls.filter((c) => c.name === 'deleteBuffer')).toHaveLength(4);
  });

  it('a hit must carry the attribute asked for, and the handle it replaces lives out the frame', () => {
    const trim = { location: 3, size: 4 as const, data: new Float32Array(16) };
    const bare = cache.handleFor(sampleMesh);
    const trimmed = cache.handleFor(sampleMesh, trim);
    expect(trimmed).not.toBe(bare);
    expect(cache.handleFor(sampleMesh, trim)).toBe(trimmed);
    const moved = cache.handleFor(sampleMesh, { ...trim, location: 5 });
    expect(moved).not.toBe(trimmed);
    expect(recorder.calls.some((c) => c.name === 'deleteBuffer')).toBe(false);
    expect(cache._transientCount()).toBe(2);
    cache.freeTransient();
    expect(recorder.calls.filter((c) => c.name === 'deleteBuffer')).toHaveLength(5);
  });

  it('uploads afresh after dispose, and frees that upload on the next dispose', () => {
    const first = cache.handleFor(sampleMesh);
    cache.dispose();
    recorder.reset();
    const second = cache.handleFor(sampleMesh);
    expect(second).not.toBe(first);
    expect(recorder.calls.some((c) => c.name === 'createVertexArray')).toBe(true);
    recorder.reset();
    cache.dispose();
    expect(recorder.calls.filter((c) => c.name === 'deleteVertexArray').length).toBe(1);
  });
});
