import { afterEach, describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import type { DrawCommand } from './DrawCommand';
import { ID_UNIFORM } from './shaders/idOutput';
import { glUniformLocation } from './gpu/webgl/GlProgram';
import { idMask } from './draw/idRender';
import { programSourceRegistry, registerProgram, _resetProgramRegistryForTests } from './shaders/registerProgram';

const rect = (x: number): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y: 0, width: 10, height: 10 },
  fill: { paint: { kind: 'solid', color: '#f00' } },
});
const tagged = (pickId: number, ...children: DrawCommand[]): DrawCommand => ({ kind: 'group', pickId, children });

function setup() {
  const rec = createGLRecorder();
  const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 50, dpr: 2 });
  rec.reset();
  return { rec, r, named: (name: string) => rec.calls.filter((c) => c.name === name) };
}

describe('WeaselRenderer.renderIds', () => {
  it('draws into a buffer of its own with ids beside color, and reads the ids back', () => {
    const { r, named, rec } = setup();
    const out = r.renderIds([tagged(7, rect(0))]);
    expect(out).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
    expect(out.data).toHaveLength(200 * 100);
    expect(named('framebufferTexture2D').map((c) => c.args[1])).toContain(rec.gl.COLOR_ATTACHMENT1);
    expect(named('readBuffer').map((c) => c.args[0])).toEqual([rec.gl.COLOR_ATTACHMENT1, rec.gl.COLOR_ATTACHMENT0]);
    expect(named('readPixels')[0].args.slice(0, 4)).toEqual([0, 0, 200, 100]);
  });

  it('gives each draw the id of the group it is in, closing a batched run where the id changes', () => {
    const { r, named } = setup();
    r.renderIds([tagged(1, rect(0), rect(20)), tagged(2, rect(40))]);
    const at = glUniformLocation(r._batchFill(), ID_UNIFORM);
    expect(at).toBeDefined();
    const ids = named('uniform4f').filter((c) => c.args[0] === at);
    // The id rides a uniform the draw sets, one per draw.
    expect(ids.map((c) => Math.round((c.args[1] as number) * 255))).toEqual([1, 2]);
    expect(named('drawElements')).toHaveLength(2);
  });

  it('reads only the device pixels a rect touches, and draws only what can reach them', () => {
    const { r, named } = setup();
    const out = r.renderIds([tagged(1, rect(0)), tagged(2, rect(60))], undefined, { rect: { x: 65, y: 5, width: 0, height: 0 } });
    expect(out).toMatchObject({ x: 130, y: 10, width: 1, height: 1 });
    expect(named('scissor')[0].args).toEqual([130, 89, 1, 1]);
    expect(named('drawElements')).toHaveLength(1);
  });

  it('leaves the canvas and the last frame\'s stats alone', () => {
    const { r, named } = setup();
    r.render([rect(0)]);
    const stats = r.lastFrameStats();
    r.renderIds([tagged(1, rect(0))]);
    expect(r.lastFrameStats()).toBe(stats);
    expect(named('bindFramebuffer').at(-1)!.args[1]).toBeNull();
  });

  it('refuses an id an id frame cannot carry', () => {
    const { r } = setup();
    expect(() => r.renderIds([tagged(0x1000000, rect(0))])).toThrow(RangeError);
  });
});

describe('idMask', () => {
  it('marks the pixels holding an id it takes', () => {
    const buffer = { x: 0, y: 0, width: 4, height: 1, data: new Uint32Array([0, 3, 5, 3]) };
    expect([...idMask(buffer, new Set([3]))]).toEqual([0, 1, 0, 1]);
    expect([...idMask(buffer, (id) => id > 4)]).toEqual([0, 0, 1, 0]);
    expect([...idMask(buffer, (id) => id === 0)]).toEqual([1, 0, 0, 0]);
    expect([...idMask(buffer, new Set([0]))]).toEqual([1, 0, 0, 0]);
  });
});

describe('WeaselRenderer.renderIdsAsync', () => {
  it('rejects, rather than throwing, when the id frame fails', async () => {
    const { r } = setup();
    const bad = [{ kind: 'group', composite: 'multiply', children: [] }] as unknown as DrawCommand[];
    let result: Promise<unknown> | undefined;
    expect(() => { result = r.renderIdsAsync(bad); }).not.toThrow();
    await expect(result).rejects.toThrow(RangeError);
  });
});

describe('WeaselRenderer.renderIds with drawnPrograms', () => {
  const frag = (marker: string) => `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(${marker}); }
`;
  const compiledSince = (rec: ReturnType<typeof createGLRecorder>, from: number, marker: string) =>
    rec.calls.slice(from).some((c) => c.name === 'shaderSource' && String(c.args[1]).includes(marker));

  afterEach(() => _resetProgramRegistryForTests());

  it('draws with the program the last render drew, leaving a replacement for the next render', () => {
    const { rec, r } = setup();
    const program = registerProgram('ids-hot', { glsl: { frag: frag('1.0') } });
    const frame = [tagged(1, { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 } })];
    r.render(frame);
    registerProgram('ids-hot', { glsl: { frag: frag('0.5') } }, { replace: true });
    let from = rec.calls.length;
    r.renderIds(frame, undefined, { drawnPrograms: true });
    expect(compiledSince(rec, from, 'vec4(0.5)')).toBe(false);
    from = rec.calls.length;
    r.render(frame);
    expect(compiledSince(rec, from, 'vec4(0.5)')).toBe(true);
  });

  const shaderFrame = (program: ReturnType<typeof registerProgram>) =>
    [tagged(1, { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 } })];

  it.each<[string, (r: WeaselRenderer, id: string, frame: DrawCommand[]) => void]>([
    ['a plain id frame', (r, _, frame) => { r.renderIds(frame); }],
    ['a tile bake', (r, _, frame) => { r.tiles.bake(frame, 16); }],
    ['registering the replacement', (r, id) => { r.registerProgram({ id }); }],
    ['replacing it twice', (r, id) => {
      r.registerProgram({ id });
      registerProgram(id, { glsl: { frag: frag('0.4') } }, { replace: true });
      r.registerProgram({ id });
    }],
  ])('draws with the program on the canvas after %s, and the next render with the replacement', (_, advance) => {
    const { rec, r, named } = setup();
    const program = registerProgram('ids-kept', { glsl: { frag: frag('1.0') } });
    const frame = shaderFrame(program);
    const drawnWith = (draw: () => void) => {
      const from = rec.calls.length;
      draw();
      return rec.calls.slice(from).filter((c) => c.name === 'useProgram').map((c) => c.args[0]);
    };
    const pick = () => { r.renderIds(frame, undefined, { drawnPrograms: true }); };
    r.render(frame);
    const shader = named('shaderSource').find((c) => String(c.args[1]).includes('vec4(1.0)'))!.args[0];
    const shown = named('attachShader').find((c) => c.args[1] === shader)!.args[0];
    registerProgram('ids-kept', { glsl: { frag: frag('0.5') } }, { replace: true });
    advance(r, 'ids-kept', frame);
    const deletes = () => named('deleteProgram').filter((c) => c.args[0] === shown).length;
    expect(drawnWith(pick)).toContain(shown);
    expect(deletes()).toBe(0);
    expect(drawnWith(() => r.render(frame))).not.toContain(shown);
    expect(drawnWith(pick)).not.toContain(shown);
    r.render(frame);
    r.dispose();
    expect(deletes()).toBe(1);
  });

  it('draws with a program whose source was released since, until the next render', () => {
    const { rec, r } = setup();
    const release = programSourceRegistry.register('ids-released', { glsl: { frag: frag('1.0') } });
    const frame = shaderFrame({ id: 'ids-released' });
    r.render(frame);
    release();
    r.renderIds([]);
    const draws = () => {
      const from = rec.calls.length;
      r.renderIds(frame, undefined, { drawnPrograms: true });
      return rec.calls.slice(from).filter((c) => c.name.startsWith('draw') && c.name !== 'drawBuffers').length;
    };
    expect(draws()).toBeGreaterThan(0);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    r.render(frame);
    expect(draws()).toBe(0);
    warn.mockRestore();
  });

  it('still compiles a program no frame has drawn yet', () => {
    const { rec, r } = setup();
    const program = registerProgram('ids-new', { glsl: { frag: frag('0.25') } });
    const from = rec.calls.length;
    r.renderIds([tagged(1, { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 } })], undefined, { drawnPrograms: true });
    expect(compiledSince(rec, from, 'vec4(0.25)')).toBe(true);
  });

  it('without it, draws with the replacement as render would now', () => {
    const { rec, r } = setup();
    const program = registerProgram('ids-now', { glsl: { frag: frag('1.0') } });
    const frame = [tagged(1, { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 } })];
    r.render(frame);
    registerProgram('ids-now', { glsl: { frag: frag('0.75') } }, { replace: true });
    const from = rec.calls.length;
    r.renderIds(frame);
    expect(compiledSince(rec, from, 'vec4(0.75)')).toBe(true);
  });
});

describe('WeaselRenderer.renderIds over an opaque canvas', () => {
  function opaqueSetup(alpha: boolean) {
    const rec = createGLRecorder({ contextAttributes: { stencil: true, alpha } });
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 50, dpr: 1 });
    rec.reset();
    return { rec, r };
  }
  const rgb8Colors = (rec: ReturnType<typeof createGLRecorder>) =>
    rec.calls.filter((c) => c.name === 'texImage2D' && c.args[2] === rec.gl.RGB8).length;

  it('draws into a root whose color has no alpha, and keeps group buffers transparent', () => {
    const { rec, r } = opaqueSetup(false);
    r.renderIds([tagged(1, { kind: 'group', isolate: true, children: [rect(0)] })]);
    expect(rgb8Colors(rec)).toBe(1);
  });

  it('draws into an ordinary root over a canvas with alpha', () => {
    const { rec, r } = opaqueSetup(true);
    r.renderIds([tagged(1, rect(0))]);
    expect(rgb8Colors(rec)).toBe(0);
  });
});
