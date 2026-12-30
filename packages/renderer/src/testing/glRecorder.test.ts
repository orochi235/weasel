/**
 * The recorder's Proxy answers `0` for any ALL-CAPS property it does not know
 * and a recording *function* for any lowercase one. Both failure modes are
 * silent, and both produce tests that pass against broken code — an
 * `enable(SCISSOR_TEST)` assertion compares 0 to 0, and `drawingBufferHeight`
 * arithmetic yields NaN. These pin the three the target-rect work depends on.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { recordAttributes } from './recordedProgramState';
import { recordedDraw } from './recordedVertices';
import { WeaselRenderer } from '../WeaselRenderer';

describe('createGLRecorder', () => {
  it('answers one location per program and name, honoring bindAttribLocation', () => {
    const { gl } = createGLRecorder();
    const a = gl.createProgram()!;
    const b = gl.createProgram()!;
    gl.bindAttribLocation(a, 3, 'a_position');
    gl.linkProgram(a);
    gl.linkProgram(b);
    expect(gl.getAttribLocation(a, 'a_position')).toBe(3);
    const color = gl.getAttribLocation(a, 'a_color');
    expect([0, 1, 2]).toContain(color);
    expect(gl.getAttribLocation(a, 'a_color')).toBe(color);
    expect(gl.getAttribLocation(b, 'a_position')).toBe(0);
    const u = gl.getUniformLocation(a, 'u_color');
    expect(gl.getUniformLocation(a, 'u_color')).toBe(u);
    expect(gl.getUniformLocation(b, 'u_color')).not.toBe(u);
  });

  it('gives every framebuffer constant a real, distinct value', () => {
    const { gl } = createGLRecorder();
    const names = [
      'FRAMEBUFFER', 'RENDERBUFFER', 'COLOR_ATTACHMENT0',
      'DEPTH_STENCIL_ATTACHMENT', 'DEPTH24_STENCIL8', 'RGBA8',
      'FRAMEBUFFER_COMPLETE',
    ] as const;
    const seen = new Map<number, string>();
    for (const name of names) {
      const value = (gl as unknown as Record<string, number>)[name];
      expect(value, `${name} reads as 0 — the proxy's answer for a constant it does not know`)
        .not.toBe(0);
      expect(seen.get(value), `${name} collides with ${seen.get(value)}`).toBeUndefined();
      seen.set(value, name);
    }
  });

  it('gives SCISSOR_TEST a value distinct from the other capability flags', () => {
    const { gl } = createGLRecorder();
    expect(gl.SCISSOR_TEST).toBe(0x0C11);
    for (const other of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) {
      expect(gl.SCISSOR_TEST).not.toBe(other);
    }
  });

  it('reports drawing-buffer dimensions as numbers, not recording functions', () => {
    const { gl } = createGLRecorder({ drawingBufferWidth: 1640, drawingBufferHeight: 800 });
    expect(gl.drawingBufferWidth).toBe(1640);
    expect(gl.drawingBufferHeight).toBe(800);
    expect(gl.drawingBufferHeight - 100).toBe(700);
  });

  it('defaults the drawing buffer to a non-zero size', () => {
    const { gl } = createGLRecorder();
    expect(typeof gl.drawingBufferWidth).toBe('number');
    expect(gl.drawingBufferWidth).toBeGreaterThan(0);
  });

  it('reports context attributes, defaulting to a stencil buffer', () => {
    expect(createGLRecorder().gl.getContextAttributes()).toMatchObject({ stencil: true });
    const noStencil = createGLRecorder({ contextAttributes: { stencil: false } });
    expect(noStencil.gl.getContextAttributes()).toMatchObject({ stencil: false });
  });

  it('mints handles and locations that a reset does not repeat', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const first = gl.createBuffer();
    const firstLoc = gl.getUniformLocation(gl.createProgram()!, 'u_x');
    recorder.reset();
    const second = gl.createBuffer();
    const secondLoc = gl.getUniformLocation(gl.createProgram()!, 'u_x');
    expect(second).not.toEqual(first);
    expect(secondLoc).not.toBe(firstLoc);
  });

  it('is not a thenable, so a promise resolves with it', async () => {
    const recorder = createGLRecorder();
    await expect(Promise.resolve(recorder.gl)).resolves.toBe(recorder.gl);
    expect(JSON.stringify({ gl: recorder.gl })).toBe('{"gl":{}}');
    expect(recorder.calls).toEqual([]);
  });

  it('records a method Object.prototype also names', () => {
    const recorder = createGLRecorder();
    (recorder.gl as unknown as { valueOf(): unknown }).valueOf();
    expect(recorder.calls.map((c) => c.name)).toEqual(['valueOf']);
  });

  it('reports its canvas as data a renderer can watch for context loss', () => {
    const recorder = createGLRecorder();
    const renderer = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    recorder.reset();
    recorder.gl.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(renderer.isContextLost()).toBe(true);
    expect(recorder.gl.drawingBufferColorSpace).toBe('srgb');
    expect(recorder.calls).toEqual([]);
  });

  it('knows every constant the renderer and its recorder tests name', () => {
    const { gl } = createGLRecorder();
    const src = join(__dirname, '..');
    const named = new Set<string>();
    for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(file) || file.includes('.browser.')) continue;
      const text = readFileSync(join(src, file), 'utf8');
      if (file.includes('.test.') && !/createGLRecorder|recorderCtx/.test(text)) continue;
      for (const m of text.matchAll(/\bgl\.([A-Z][A-Z_0-9]+(?:x\d)?)\b/g)) named.add(m[1]);
    }
    expect(named).toContain('STREAM_DRAW');
    const constants = gl as unknown as Record<string, number>;
    const zero = new Set(['NO_ERROR', 'ZERO', 'NONE', 'POINTS']);
    expect([...named].filter((name) => !constants[name] && !zero.has(name)).sort()).toEqual([]);
  });
});

it('reads back assigned context color spaces', () => {
  const { gl } = createGLRecorder();
  gl.drawingBufferColorSpace = gl.unpackColorSpace = 'display-p3';
  expect(gl.drawingBufferColorSpace).toBe('display-p3');
  expect(gl.unpackColorSpace).toBe('display-p3');
});

it('reports the resized canvas dimensions', () => {
  const { gl } = createGLRecorder();
  gl.canvas.width = 40;
  gl.canvas.height = 30;
  expect([gl.drawingBufferWidth, gl.drawingBufferHeight]).toEqual([40, 30]);
});

it('keeps linked attribute locations until the next link', () => {
  const { gl } = createGLRecorder();
  const program = gl.createProgram()!;
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);
  gl.bindAttribLocation(program, 3, 'position');
  expect(gl.getAttribLocation(program, 'position')).toBe(0);
  gl.linkProgram(program);
  expect(gl.getAttribLocation(program, 'position')).toBe(3);
});

it('tracks independent read and draw framebuffer bindings', () => {
  const { gl } = createGLRecorder();
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBeNull();
  expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBe(framebuffer);
  gl.deleteFramebuffer(framebuffer);
  expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBeNull();
});

it('keeps the bytes an upload carried when the caller refills them', () => {
  const { gl, calls } = createGLRecorder();
  const staging = new ArrayBuffer(8);
  const bytes = new Uint8Array(staging);
  const upload = (value: number, data: ArrayBuffer | ArrayBufferView): void => {
    bytes.fill(value);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data as ArrayBuffer);
  };
  for (const data of [staging, new DataView(staging, 4, 2), bytes]) upload(1, data);
  bytes.fill(2);
  const [whole, view, typed] = calls.map((call) => call.args[2]);
  expect(Array.from(new Uint8Array(whole as ArrayBuffer))).toEqual(Array(8).fill(1));
  expect((view as DataView).byteLength).toBe(2);
  expect((view as DataView).getUint8(0)).toBe(1);
  expect(Array.from(typed as Uint8Array)).toEqual(Array(8).fill(1));
});

it('answers isTexture from the first bind until the texture is deleted', () => {
  const { gl } = createGLRecorder();
  const texture = gl.createTexture();
  expect(gl.isTexture(texture)).toBe(false);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  expect(gl.isTexture(texture)).toBe(true);
  gl.bindTexture(gl.TEXTURE_2D, null);
  expect(gl.isTexture(texture)).toBe(true);
  gl.deleteTexture(texture);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  expect(gl.isTexture(texture)).toBe(false);
  expect(gl.isTexture(null)).toBe(false);
});

it('forgets what the context held once it is lost', () => {
  const { gl } = createGLRecorder();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.canvas.dispatchEvent(new Event('webglcontextlost'));
  gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
  gl.bindTexture(gl.TEXTURE_2D, texture);
  expect(gl.isTexture(texture)).toBe(false);
  expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBeNull();
  const remade = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, remade);
  expect(gl.isTexture(remade)).toBe(true);
});

it('reports the program in use as CURRENT_PROGRAM', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  const current = () => gl.getParameter(gl.CURRENT_PROGRAM) as unknown;
  const [a, b] = [gl.createProgram(), gl.createProgram()];
  expect(current()).toBeNull();
  gl.useProgram(a);
  expect(current()).toBe(a);
  gl.useProgram(b);
  recorder.reset();
  expect(current()).toBe(b);
  gl.canvas.dispatchEvent(new Event('webglcontextlost'));
  expect(current()).toBeNull();
});

describe('a handle from before a context loss', () => {
  const loseAndRestore = (gl: WebGL2RenderingContext) => {
    gl.canvas.dispatchEvent(new Event('webglcontextlost'));
    gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
  };

  it('binds no framebuffer after the restore', () => {
    const { gl } = createGLRecorder();
    const old = gl.createFramebuffer();
    loseAndRestore(gl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, old);
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBeNull();
    expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBeNull();
    const fresh = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fresh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, old);
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBe(fresh);
  });

  it('finds no attribute or uniform of a program from before it', () => {
    const { gl } = createGLRecorder();
    const old = gl.createProgram()!;
    gl.bindAttribLocation(old, 3, 'a_position');
    gl.linkProgram(old);
    gl.getUniformLocation(old, 'u_color');
    loseAndRestore(gl);
    expect(gl.getAttribLocation(old, 'a_position')).toBe(-1);
    expect(gl.getUniformLocation(old, 'u_color')).toBeNull();
    const fresh = gl.createProgram()!;
    gl.linkProgram(fresh);
    expect(gl.getAttribLocation(fresh, 'a_position')).toBe(0);
    expect(gl.getUniformLocation(fresh, 'u_color')).not.toBeNull();
  });

  it('is not made current by useProgram', () => {
    const { gl } = createGLRecorder();
    const old = gl.createProgram();
    gl.canvas.dispatchEvent(new Event('webglcontextlost'));
    gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
    gl.useProgram(old);
    expect(gl.getParameter(gl.CURRENT_PROGRAM)).toBeNull();
  });

  it('leaves a handle the recorder never minted alive', () => {
    const { gl } = createGLRecorder();
    loseAndRestore(gl);
    const own = {} as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, own);
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBe(own);
  });
});

it('mints new uniform locations when a program links again', () => {
  const { gl } = createGLRecorder();
  const program = gl.createProgram()!;
  gl.linkProgram(program);
  const first = gl.getUniformLocation(program, 'u_color');
  expect(gl.getUniformLocation(program, 'u_color')).toBe(first);
  gl.linkProgram(program);
  expect(gl.getUniformLocation(program, 'u_color')).not.toBe(first);
});

it('answers one uniform location for an array and its first element', () => {
  const { gl } = createGLRecorder();
  const program = gl.createProgram()!;
  gl.linkProgram(program);
  const first = gl.getUniformLocation(program, 'u_weights[0]');
  expect(gl.getUniformLocation(program, 'u_weights')).toBe(first);
  expect(gl.getUniformLocation(program, 'u_weights[1]')).not.toBe(first);
  expect(gl.getUniformLocation(program, 'u_lights[0].color')).not.toBe(gl.getUniformLocation(program, 'u_lights[1].color'));
});

it('reports the context lost from the loss to the restore, as a renderer attaching meanwhile sees it', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  expect(gl.isContextLost()).toBe(false);
  gl.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  expect(gl.isContextLost()).toBe(true);
  const renderer = new WeaselRenderer({ gl, width: 800, height: 600, dpr: 1 });
  expect(renderer.isContextLost()).toBe(true);
  gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(gl.isContextLost()).toBe(false);
});

describe('while the context is lost', () => {
  const lose = (gl: WebGL2RenderingContext) => gl.canvas.dispatchEvent(new Event('webglcontextlost'));
  const restore = (gl: WebGL2RenderingContext) => gl.canvas.dispatchEvent(new Event('webglcontextrestored'));

  it('hands out handles that are dead then and after the restore', () => {
    const { gl, calls } = createGLRecorder();
    lose(gl);
    const texture = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    expect(texture).not.toBeNull();
    const use = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      return gl.isTexture(texture);
    };
    expect(use()).toBe(false);
    expect(calls.map((call) => call.name)).toEqual([
      'createTexture', 'createFramebuffer', 'bindTexture', 'bindFramebuffer', 'isTexture',
    ]);
    restore(gl);
    expect(use()).toBe(false);
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBeNull();
  });

  it('changes nothing for a call given no handle of its own, or one it never minted', () => {
    const { gl } = createGLRecorder();
    lose(gl);
    const own = {} as WebGLProgram;
    gl.useProgram(own);
    gl.bindFramebuffer(gl.FRAMEBUFFER, own as WebGLFramebuffer);
    gl.bindAttribLocation(own, 3, 'a_position');
    gl.linkProgram(own);
    gl.enableVertexAttribArray(0);
    restore(gl);
    expect(gl.getParameter(gl.CURRENT_PROGRAM)).toBeNull();
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBeNull();
    expect(gl.getAttribLocation(own, 'a_position')).toBe(0);
  });

  it('answers queries as WebGL does', () => {
    const { gl } = createGLRecorder();
    lose(gl);
    const program = gl.createProgram();
    expect(gl.getAttribLocation(program, 'a_position')).toBe(-1);
    expect(gl.getUniformLocation(program, 'u_color')).toBeNull();
    expect(gl.getProgramParameter(program, gl.LINK_STATUS)).toBeNull();
    expect(gl.getContextAttributes()).toBeNull();
    expect(gl.checkFramebufferStatus(gl.FRAMEBUFFER)).toBe(gl.FRAMEBUFFER_UNSUPPORTED);
    expect([gl.getError(), gl.getError()]).toEqual([gl.CONTEXT_LOST_WEBGL, gl.NO_ERROR]);
    restore(gl);
    expect(gl.getContextAttributes()).toMatchObject({ stencil: true });
  });
});

it('holds a deleted current program’s inputs until another program is used', () => {
  const attributes = recordAttributes();
  const [program, shader] = [{}, {}];
  attributes.createShader(shader, 0x8B31);
  attributes.shaderSource(shader, 'attribute vec2 a_position; void main() { gl_Position = vec4(a_position, 0, 1); }');
  attributes.compileShader(shader);
  attributes.attach(program, shader);
  attributes.link(program);
  attributes.remove(program, program);
  expect(attributes.inputs(program)).toEqual(new Set([0]));
  attributes.use();
  expect(attributes.inputs(program)).toBeNull();
});

describe('a link', () => {
  /** A program linked from a vertex shader of `source`, after `before` ran on it. */
  function linked(source: string, before: (gl: WebGL2RenderingContext, program: WebGLProgram) => void = () => {}) {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const program = gl.createProgram()!;
    const shader = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    before(gl, program);
    gl.linkProgram(program);
    return { recorder, gl, program, shader };
  }

  it('ignores field names that match vertex inputs while keeping actual references', () => {
    const { gl, program } = linked([
      '#version 300 es',
      'in vec4 a_color;',
      'in vec4 a_block;',
      'in vec4 rgb;',
      'in vec4 a_position;',
      'struct Tint { vec4 a_color; vec4 a_position; };',
      'uniform Tint tint;',
      'uniform Colors { vec4 a_block; } colors;',
      'void main() { gl_Position = a_position + tint.a_position + vec4(tint.a_color.rgb, 1.0) + colors.a_block; }',
    ].join('\n'));
    expect(gl.getAttribLocation(program, 'a_position')).toBe(0);
    for (const field of ['a_color', 'a_block', 'rgb']) expect(gl.getAttribLocation(program, field)).toBe(-1);
  });

  it('puts an input where its layout says, over a bound location', () => {
    const { gl, program } = linked(
      '#version 300 es\nlayout(location = 3) in vec2 a_position;\nin vec4 a_color;\nvoid main() { gl_Position = vec4(a_position, 0, 1) + a_color; }',
      (gl, program) => gl.bindAttribLocation(program, 0, 'a_position'),
    );
    expect(gl.getAttribLocation(program, 'a_position')).toBe(3);
    expect(gl.getAttribLocation(program, 'a_color')).toBe(0);
    expect(gl.getAttribLocation(program, 'a_missing')).toBe(-1);
  });

  it('gives an input the shader never reads no location, and leaves its slots to the others', () => {
    const { gl, program } = linked([
      '#version 300 es',
      '#define READ a_position',
      'in vec2 a_uv;',
      'in vec2 a_position;',
      'layout(location = 1) in vec4 a_unread;',
      'in vec4 a_color;',
      'void main() { gl_Position = vec4(READ, 0, 1) + a_color; }',
    ].join('\n'));
    expect(gl.getAttribLocation(program, 'a_uv')).toBe(-1);
    expect(gl.getAttribLocation(program, 'a_unread')).toBe(-1);
    expect(gl.getAttribLocation(program, 'a_position')).toBe(0);
    expect(gl.getAttribLocation(program, 'a_color')).toBe(1);
  });

  it('reads layout locations through macros, and skips inputs in inactive branches and comments', () => {
    const { gl, program } = linked([
      '#version 300 es',
      '#define POS 2',
      '// in vec2 a_commented;',
      '#if 0',
      'in vec2 a_inactive;',
      '#endif',
      'layout(location = POS + 1) in highp vec2 a_position;',
      'in mat3 a_matrix;',
      'in vec2 a_uv;',
      'void main() { vec3 p = a_matrix * vec3(a_position + a_uv, 1); }',
    ].join('\n'));
    expect(gl.getAttribLocation(program, 'a_position')).toBe(3);
    expect(gl.getAttribLocation(program, 'a_matrix')).toBe(0);
    expect(gl.getAttribLocation(program, 'a_uv')).toBe(4);
    expect(gl.getAttribLocation(program, 'a_inactive')).toBe(-1);
    expect(gl.getAttribLocation(program, 'a_commented')).toBe(-1);
  });

  it('reads a layout location written with parentheses, and the qualifiers after it', () => {
    const { gl, program } = linked([
      '#version 300 es',
      '#define SLOT(n) ((n) + 1)',
      'layout(location = (1 + 2)) in vec2 a_position;',
      'layout(location = SLOT(4)) in vec2 a_uv;',
      'void main() { gl_Position = vec4(a_position, a_uv); }',
    ].join('\n'));
    expect(gl.getAttribLocation(program, 'a_position')).toBe(3);
    expect(gl.getAttribLocation(program, 'a_uv')).toBe(5);
  });

  it('places a GLSL ES 1.00 shader’s attributes, bound ones first', () => {
    const { gl, program } = linked([
      '#if __VERSION__ == 100',
      'attribute highp vec2 a_position;',
      '#endif',
      'attribute mat3 a_matrix;',
      'attribute vec4 a_color;',
      'attribute vec4 a_unread;',
      'void main() { gl_Position = vec4(a_matrix * vec3(a_position, 1.0), 1.0) + a_color; }',
    ].join('\n'), (gl, program) => gl.bindAttribLocation(program, 3, 'a_position'));
    expect(gl.getAttribLocation(program, 'a_position')).toBe(3);
    expect(gl.getAttribLocation(program, 'a_matrix')).toBe(0);
    expect(gl.getAttribLocation(program, 'a_color')).toBe(4);
    expect(gl.getAttribLocation(program, 'a_unread')).toBe(-1);
  });

  it('takes the source the shader last compiled and the bindings as they stood at the link', () => {
    const { gl, program, shader } = linked('#version 300 es\nin vec2 a_position;\nvoid main() { vec2 p = a_position; }');
    gl.shaderSource(shader, '#version 300 es\nlayout(location = 5) in vec2 a_position;\nvoid main() { vec2 p = a_position; }');
    expect(gl.getAttribLocation(program, 'a_position')).toBe(0);
    gl.linkProgram(program);
    expect(gl.getAttribLocation(program, 'a_position'), 'linked before the new source compiled').toBe(0);
    gl.compileShader(shader);
    gl.bindAttribLocation(program, 7, 'a_position');
    expect(gl.getAttribLocation(program, 'a_position')).toBe(0);
    gl.linkProgram(program);
    expect(gl.getAttribLocation(program, 'a_position')).toBe(5);
  });

  /** A path program reading attribute 0 and a batch one reading 0 and 1, both attributes enabled over an upload of
   *  their own, and how many floats each upload a draw was given has. */
  function twoPrograms() {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const program = (source: string, position: string) => {
      const p = gl.createProgram()!;
      const shader = gl.createShader(gl.VERTEX_SHADER)!;
      gl.shaderSource(shader, `#version 300 es\n${source}\nvoid main() { gl_Position = ${position}; }`);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      gl.linkProgram(p);
      return p;
    };
    const path = program('layout(location = 0) in vec2 a_position;', 'vec4(a_position, 0, 1)');
    const batch = program('layout(location = 0) in vec2 a_position;\nlayout(location = 1) in vec4 a_color;', 'vec4(a_position, 0, 1) + a_color');
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1]), gl.STREAM_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(1);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12).fill(1), gl.STREAM_DRAW);
    const given = () => recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [draw.uploads.map((u) => u.length)] : [];
    });
    return { gl, path, batch, given };
  }

  it('leaves an enabled attribute the program has no input for out of its draw', () => {
    const { gl, path, batch, given } = twoPrograms();
    gl.useProgram(path);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(batch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[6], [12]]);
  });

  it('keeps a deleted program’s inputs for its draws while it is in use, and answers no lookup on it', () => {
    const { gl, path, batch, given } = twoPrograms();
    gl.useProgram(path);
    expect(gl.getUniformLocation(path, 'u_color')).not.toBeNull();
    gl.deleteProgram(path);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(gl.getUniformLocation(path, 'u_color')).toBeNull();
    expect(gl.getAttribLocation(path, 'a_color')).toBe(-1);
    gl.useProgram(batch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[6], [12]]);
    expect(gl.getUniformLocation(path, 'u_color')).toBeNull();
    expect(gl.getAttribLocation(path, 'a_color')).toBe(-1);
  });

  it('still reads only its own inputs once its program is deleted while current', () => {
    const { recorder, gl, program } = linked('#version 300 es\nin vec2 a_position;\nvoid main() { vec2 p = a_position; }');
    for (const [index, value] of [[0, 1], [1, 2]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.vertexAttribPointer(index, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(index);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([value, value]), gl.STREAM_DRAW);
    }
    gl.useProgram(program);
    gl.deleteProgram(program);
    expect(gl.getParameter(gl.CURRENT_PROGRAM)).toBe(program);
    expect(gl.getAttribLocation(program, 'a_position')).toBe(-1);
    gl.drawArrays(gl.POINTS, 0, 1);
    expect(recordedDraw(recorder.calls.at(-1)!)?.uploads).toEqual([new Float32Array([1, 1])]);
    gl.useProgram(null);
    gl.useProgram(program);
    expect(gl.getParameter(gl.CURRENT_PROGRAM), 'a deleted program is not used again').toBeNull();
  });
});

it('records no vertex reads for an indexed draw made entirely of restart markers', () => {
  const { gl, calls } = createGLRecorder();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0xffff, 0xffff]), gl.STATIC_DRAW);
  gl.drawElements(gl.TRIANGLES, 2, gl.UNSIGNED_SHORT, 0);
  expect(recordedDraw(calls.at(-1)!)).toBeUndefined();
});

it('leaves bindings intact when a deleted object is bound again', () => {
  const { gl } = createGLRecorder();
  const buffer = gl.createBuffer();
  const array = gl.createVertexArray();
  const framebuffer = gl.createFramebuffer();
  gl.deleteBuffer(buffer);
  gl.deleteVertexArray(array);
  gl.deleteFramebuffer(framebuffer);

  const boundBuffer = gl.createBuffer();
  const boundArray = gl.createVertexArray();
  const boundFramebuffer = gl.createFramebuffer();
  gl.bindVertexArray(boundArray);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, boundBuffer);
  gl.bindFramebuffer(gl.FRAMEBUFFER, boundFramebuffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bindVertexArray(array);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  expect(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)).toBe(boundBuffer);
  expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBe(boundArray);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(boundFramebuffer);
});
