import type { Mat4 } from '@weasel-js/geom/3d';
import { logDepthUniform, type LogDepth } from '../projection/logDepth';
import { appendRunSpan, drawLineSpans, type LineSpan } from './cover';
import { LINE_FLOATS, runEndAt } from './pack';
import { LINE_FS, LINE_FS_LOG_DEPTH, LINE_VS } from './pass.glsl';
import { SCREEN_FLOATS, writeRunScreenLengths } from './screen';

/** Options for {@link LinePass.draw}. */
export interface LineDrawOptions {
  /** Hide the parts of a line behind what the bound depth buffer holds. Default true. */
  depthTest?: boolean;
  /** Test against log depth, as `cameraFrame(...).logDepth` gives it, for a buffer the host wrote that way. Default
   *  `null`: standard depth. */
  logDepth?: LogDepth | null;
}

/**
 * Lines drawn into a WebGL2 context the host owns. The kernel hosts a renderer
 * rather than owning one; this is a pass that renderer calls, between its own.
 */
export interface LinePass {
  /**
   * Draw `vertices`, as {@link packLines} lays them out, into the bound
   * framebuffer under the host's `gl.viewport`. `viewProjection` takes the
   * packed points, the world less the origin they were packed against, to clip
   * space: `cameraFrame`'s, with `packLines(lines, frame.origin)`. `size` is
   * that viewport in CSS pixels, the unit a
   * line's width is given in. Depth is tested, not written, and blending is
   * straight alpha. Where the framebuffer has a stencil buffer, a translucent
   * line covers each pixel once, however it overlaps itself: its stencil's
   * lowest bit must be clear, and is left clear, and such a line ignores the
   * host's stencil test. The capabilities, depth mask, blend function, program,
   * blend equation, stencil state, color mask, vertex array and array buffer it
   * changes are put back as it found them.
   */
  draw(
    vertices: Float32Array,
    viewProjection: Mat4,
    size: { width: number; height: number },
    options?: LineDrawOptions,
  ): void;
  dispose(): void;
}

/** `[size, offset]` per attribute location read from the packed vertices, in floats, in `LINE_FLOATS` order. */
const ATTRIBUTES: readonly (readonly [number, number])[] = [
  [3, 0], [3, 3], [3, 6], [2, 9], [4, 11], [3, 15], [4, 19],
];
/** The location of the lengths on screen the pass measures each draw, from a buffer of its own. */
const SCREEN_LOCATION = ATTRIBUTES.length;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`kernel3d line pass: shader failed to compile: ${log}`);
  }
  return shader;
}

/** A linked program, or a throw that leaves no shader or program of its making behind. */
function link(gl: WebGL2RenderingContext, fragment: string): WebGLProgram {
  let vs: WebGLShader | null = null;
  let fs: WebGLShader | null = null;
  const program = gl.createProgram()!;
  try {
    vs = compile(gl, gl.VERTEX_SHADER, LINE_VS);
    fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`kernel3d line pass: program failed to link: ${gl.getProgramInfoLog(program)}`);
    }
  } catch (err) {
    gl.deleteProgram(program);
    throw err;
  } finally {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
  }
  return program;
}

interface LineProgram {
  program: WebGLProgram;
  viewProjection: WebGLUniformLocation | null;
  halfViewport: WebGLUniformLocation | null;
  logDepth: WebGLUniformLocation | null;
}

function createLineProgram(gl: WebGL2RenderingContext, fragment: string): LineProgram {
  const program = link(gl, fragment);
  return {
    program,
    viewProjection: gl.getUniformLocation(program, 'u_viewProjection'),
    halfViewport: gl.getUniformLocation(program, 'u_halfViewport'),
    logDepth: gl.getUniformLocation(program, 'u_logDepth'),
  };
}

/** A {@link LinePass} on `gl`: a program per depth mode, the log one built on first use, one vertex array, and two
 *  buffers refilled each draw: the packed vertices, and the lengths on screen measured from them. */
export function createLinePass(gl: WebGL2RenderingContext): LinePass {
  const standard = createLineProgram(gl, LINE_FS);
  let log: LineProgram | null = null;
  const buffer = gl.createBuffer();
  const screenBuffer = gl.createBuffer();
  const vao = gl.createVertexArray();

  const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
  const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  ATTRIBUTES.forEach(([size, offset], loc) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, LINE_FLOATS * 4, offset * 4);
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, screenBuffer);
  gl.enableVertexAttribArray(SCREEN_LOCATION);
  gl.vertexAttribPointer(SCREEN_LOCATION, 3, gl.FLOAT, false, SCREEN_FLOATS * 4, 0);
  gl.enableVertexAttribArray(SCREEN_LOCATION + 1);
  gl.vertexAttribPointer(SCREEN_LOCATION + 1, 2, gl.FLOAT, false, SCREEN_FLOATS * 4, 3 * 4);
  gl.bindVertexArray(prevVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);

  const matrix = new Float32Array(16);
  let screen = new Float32Array(0);

  return {
    draw(vertices, vp, size, options = {}) {
      if (vertices.length === 0) return;
      const was = {
        program: gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null,
        vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null,
        buffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null,
        blend: gl.isEnabled(gl.BLEND),
        depth: gl.isEnabled(gl.DEPTH_TEST),
        cull: gl.isEnabled(gl.CULL_FACE),
        depthMask: gl.getParameter(gl.DEPTH_WRITEMASK) as boolean,
        blendFunc: [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA]
          .map((p) => gl.getParameter(p) as number) as [number, number, number, number],
        blendEquation: [gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA]
          .map((p) => gl.getParameter(p) as number) as [number, number],
      };

      const logDepth = options.logDepth ?? null;
      const p = logDepth ? (log ??= createLineProgram(gl, LINE_FS_LOG_DEPTH)) : standard;
      gl.useProgram(p.program);
      matrix.set(vp);
      gl.uniformMatrix4fv(p.viewProjection, false, matrix);
      const half = { x: Math.max(1, size.width) / 2, y: Math.max(1, size.height) / 2 };
      gl.uniform2f(p.halfViewport, half.x, half.y);
      if (logDepth) gl.uniform3fv(p.logDepth, logDepthUniform(logDepth));
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // A segment's quad winds whichever way its direction on screen turns it.
      gl.disable(gl.CULL_FACE);
      if (options.depthTest ?? true) gl.enable(gl.DEPTH_TEST);
      else gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
      const count = vertices.length / LINE_FLOATS;
      gl.bindBuffer(gl.ARRAY_BUFFER, screenBuffer);
      // Headless runs read nothing from it, so a buffer that only they fill is uploaded only as it grows.
      if (screen.length < count * SCREEN_FLOATS) {
        screen = new Float32Array(count * SCREEN_FLOATS);
        gl.bufferData(gl.ARRAY_BUFFER, screen.byteLength, gl.DYNAMIC_DRAW);
      }
      const lengths = screen.subarray(0, count * SCREEN_FLOATS);
      // One walk in memory order serves both: the vertex array is far larger than the cache.
      const spans: LineSpan[] = [];
      let measured = false;
      for (let first = 0, end = 0; first < count; first = end) {
        end = runEndAt(vertices, first);
        if (writeRunScreenLengths(vertices, first, end, vp, half, lengths)) measured = true;
        appendRunSpan(spans, vertices, first, end);
      }
      if (measured) gl.bufferSubData(gl.ARRAY_BUFFER, 0, lengths);
      drawLineSpans(gl, spans);

      gl.useProgram(was.program);
      gl.bindVertexArray(was.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, was.buffer);
      const set = (cap: number, on: boolean) => (on ? gl.enable(cap) : gl.disable(cap));
      set(gl.BLEND, was.blend);
      set(gl.DEPTH_TEST, was.depth);
      set(gl.CULL_FACE, was.cull);
      gl.depthMask(was.depthMask);
      gl.blendFuncSeparate(...was.blendFunc);
      gl.blendEquationSeparate(...was.blendEquation);
    },

    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(screenBuffer);
      gl.deleteProgram(standard.program);
      if (log) gl.deleteProgram(log.program);
    },
  };
}
