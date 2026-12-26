/**
 * Proxy-based recording WebGL2 context for unit tests.
 *
 * Records every method call as { name, args, result } so tests can assert
 * against the call sequence. Returns synthetic handles for object creation
 * (createShader/Program/Buffer/etc.); reports truthy for *Parameter status
 * queries (i.e. assumes shader/program compilation succeeded). NOT a renderer
 * correctness check: it sees the call sequence, never a pixel.
 */

import { getOwn } from '@weasel-js/registry';

import { paintTextures } from '../draw/paintBind';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import type { PaintBindContext } from '../paintKinds';
import { recordedArg } from './recordedArg';
import { recordVertexState } from './recordedVertices';
import { recordAttributes, recordUniforms } from './recordedProgramState';
import { NOT_METHODS } from './standInKeys';

/** One recorded call on the context: its name, its arguments, and what it returned. */
export interface GLCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly result: unknown;
}

/** What the recorded context reports about itself. */
export interface GLRecorderOptions {
  /** Reported as `gl.drawingBufferWidth`. Default 800. */
  drawingBufferWidth?: number;
  /** Reported as `gl.drawingBufferHeight`. Default 600. */
  drawingBufferHeight?: number;
  /** Returned by `gl.getContextAttributes()`. Default `{ stencil: true }`. */
  contextAttributes?: Partial<WebGLContextAttributes>;
  activeUniforms?: readonly WebGLActiveInfo[];
}

/** A stand-in context and the calls made on it, oldest first. */
export interface GLRecorder {
  readonly gl: WebGL2RenderingContext;
  readonly calls: GLCall[];
  reset(): void;
}

const GL_CONSTANTS: Readonly<Record<string, number>> = {
  // Shader / program
  VERTEX_SHADER: 0x8B31,
  FRAGMENT_SHADER: 0x8B30,
  COMPILE_STATUS: 0x8B81,
  LINK_STATUS: 0x8B82,
  ACTIVE_UNIFORMS: 0x8B86,
  SAMPLER_2D: 0x8B5E,
  SAMPLER_2D_SHADOW: 0x8B62,
  INT_SAMPLER_2D: 0x8DCA,
  UNSIGNED_INT_SAMPLER_2D: 0x8DD2,
  SAMPLER_3D: 0x8B5F,
  SAMPLER_CUBE: 0x8B60,
  SAMPLER_2D_ARRAY: 0x8DC1,
  SAMPLER_2D_ARRAY_SHADOW: 0x8DC4,
  SAMPLER_CUBE_SHADOW: 0x8DC5,
  INT_SAMPLER_3D: 0x8DCB,
  INT_SAMPLER_CUBE: 0x8DCC,
  INT_SAMPLER_2D_ARRAY: 0x8DCF,
  UNSIGNED_INT_SAMPLER_3D: 0x8DD3,
  UNSIGNED_INT_SAMPLER_CUBE: 0x8DD4,
  UNSIGNED_INT_SAMPLER_2D_ARRAY: 0x8DD7,
  FLOAT_VEC2: 0x8B50,
  FLOAT_VEC3: 0x8B51,
  INT_VEC2: 0x8B53,
  INT_VEC3: 0x8B54,
  INT_VEC4: 0x8B55,
  BOOL: 0x8B56,
  BOOL_VEC2: 0x8B57,
  BOOL_VEC3: 0x8B58,
  BOOL_VEC4: 0x8B59,
  UNSIGNED_INT_VEC2: 0x8DC6,
  UNSIGNED_INT_VEC3: 0x8DC7,
  UNSIGNED_INT_VEC4: 0x8DC8,
  FLOAT_MAT2: 0x8B5A,
  FLOAT_MAT3: 0x8B5B,
  FLOAT_MAT4: 0x8B5C,
  FLOAT_MAT2x3: 0x8B65,
  FLOAT_MAT2x4: 0x8B66,
  FLOAT_MAT3x2: 0x8B67,
  FLOAT_MAT3x4: 0x8B68,
  FLOAT_MAT4x2: 0x8B69,
  FLOAT_MAT4x3: 0x8B6A,
  INT: 0x1404,
  FLOAT_VEC4: 0x8B52,
  // Buffer targets
  ARRAY_BUFFER: 0x8892,
  ELEMENT_ARRAY_BUFFER: 0x8893,
  COPY_READ_BUFFER: 0x8F36,
  COPY_WRITE_BUFFER: 0x8F37,
  STATIC_DRAW: 0x88E4,
  DYNAMIC_DRAW: 0x88E8,
  // Types
  FLOAT: 0x1406,
  UNSIGNED_INT: 0x1405,
  UNSIGNED_SHORT: 0x1403,
  BYTE: 0x1400,
  SHORT: 0x1402,
  HALF_FLOAT: 0x140B,
  INT_2_10_10_10_REV: 0x8D9F,
  UNSIGNED_INT_2_10_10_10_REV: 0x8368,
  // Primitives
  TRIANGLES: 0x0004,
  // Errors / state
  NO_ERROR: 0,
  DEPTH_TEST: 0x0B71,
  BLEND: 0x0BE2,
  STENCIL_TEST: 0x0B90,
  CULL_FACE: 0x0B44,
  RASTERIZER_DISCARD: 0x8C89,
  SAMPLE_ALPHA_TO_COVERAGE: 0x809E,
  SAMPLE_COVERAGE: 0x80A0,
  POLYGON_OFFSET_FILL: 0x8037,
  FUNC_ADD: 0x8006,
  UNPACK_FLIP_Y_WEBGL: 0x9240,
  UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241,
  UNPACK_COLORSPACE_CONVERSION_WEBGL: 0x9243,
  BROWSER_DEFAULT_WEBGL: 0x9244,
  UNPACK_ALIGNMENT: 0x0CF5,
  UNPACK_ROW_LENGTH: 0x0CF2,
  UNPACK_SKIP_ROWS: 0x0CF3,
  UNPACK_SKIP_PIXELS: 0x0CF4,
  PIXEL_UNPACK_BUFFER: 0x88EC,
  PIXEL_PACK_BUFFER: 0x88EB,
  PACK_ALIGNMENT: 0x0D05,
  PACK_ROW_LENGTH: 0x0D02,
  PACK_SKIP_ROWS: 0x0D03,
  PACK_SKIP_PIXELS: 0x0D04,
  MAX_TEXTURE_SIZE: 0x0D33,
  MAX_RENDERBUFFER_SIZE: 0x84E8,
  RENDERER: 0x1F01,
  SAMPLES: 0x80A9,
  // Blend factors
  SRC_ALPHA: 0x0302,
  ONE_MINUS_SRC_ALPHA: 0x0303,
  DST_ALPHA: 0x0304,
  ONE_MINUS_DST_ALPHA: 0x0305,
  ZERO: 0,
  ONE: 1,
  // Buffer bits
  COLOR_BUFFER_BIT: 0x00004000,
  STENCIL_BUFFER_BIT: 0x00000400,
  DEPTH_BUFFER_BIT: 0x00000100,
  // Stencil ops
  KEEP: 0x1E00,
  REPLACE: 0x1E01,
  INVERT: 0x150A,
  // Compare funcs
  ALWAYS: 0x0207,
  NEVER: 0x0200,
  EQUAL: 0x0202,
  NOTEQUAL: 0x0205,
  // Color masks
  BACK: 0x0405,
  FRONT_AND_BACK: 0x0408,
  // Misc constants used in step 1
  COLOR_WRITEMASK: 0x0C23,
  // Textures (step 3)
  TEXTURE_2D: 0x0DE1,
  TEXTURE0: 0x84C0,
  RGBA: 0x1908,
  RGB: 0x1907,
  RED: 0x1903,
  R8: 0x8229,
  UNSIGNED_BYTE: 0x1401,
  TEXTURE_MIN_FILTER: 0x2801,
  TEXTURE_MAX_LEVEL: 0x813D,
  TEXTURE_MAG_FILTER: 0x2800,
  LINEAR: 0x2601,
  NEAREST: 0x2600,
  TEXTURE_WRAP_S: 0x2802,
  TEXTURE_WRAP_T: 0x2803,
  CLAMP_TO_EDGE: 0x812F,
  // Wrap modes (step 4)
  REPEAT: 0x2901,
  MIRRORED_REPEAT: 0x8370,
  // Mipmap minification filter
  NEAREST_MIPMAP_LINEAR: 0x2702,
  LINEAR_MIPMAP_LINEAR: 0x2703,
  // Missing GL constants fall back to zero, which can hide mismatched arguments in assertions.
  FRAMEBUFFER: 0x8D40,
  READ_FRAMEBUFFER: 0x8CA8,
  DRAW_FRAMEBUFFER: 0x8CA9,
  RENDERBUFFER: 0x8D41,
  FRAMEBUFFER_BINDING: 0x8CA6,
  RENDERBUFFER_BINDING: 0x8CA7,
  RENDERBUFFER_SAMPLES: 0x8CAB,
  COLOR_ATTACHMENT0: 0x8CE0,
  COLOR_ATTACHMENT1: 0x8CE1,
  NONE: 0,
  CURRENT_PROGRAM: 0x8B8D,
  DRAW_FRAMEBUFFER_BINDING: 0x8CA6,
  READ_FRAMEBUFFER_BINDING: 0x8CAA,
  SCISSOR_TEST: 0x0C11,
  DEPTH_STENCIL_ATTACHMENT: 0x821A,
  DEPTH24_STENCIL8: 0x88F0,
  RGBA8: 0x8058,
  RGB8: 0x8051,
  FRAMEBUFFER_COMPLETE: 0x8CD5,
};

function syntheticHandle(name: string, seq: number): { __id: string } {
  return { __id: `${name}_${seq}` };
}

function recordFramebuffers() {
  let read: unknown = null;
  let draw: unknown = null;
  return {
    bind(target: unknown, framebuffer: unknown) {
      if (target === GL_CONSTANTS.FRAMEBUFFER || target === GL_CONSTANTS.READ_FRAMEBUFFER) read = framebuffer;
      if (target === GL_CONSTANTS.FRAMEBUFFER || target === GL_CONSTANTS.DRAW_FRAMEBUFFER) draw = framebuffer;
    },
    remove(framebuffer: unknown) {
      if (read === framebuffer) read = null;
      if (draw === framebuffer) draw = null;
    },
    lose() { read = draw = null; },
    parameter(name: unknown) {
      if (name === GL_CONSTANTS.READ_FRAMEBUFFER_BINDING) return read;
      if (name === GL_CONSTANTS.DRAW_FRAMEBUFFER_BINDING) return draw;
      return undefined;
    },
  };
}

/** Which handles `isTexture` answers for: one becomes a texture at its first bind, and a lost context's handles
 *  are forgotten, so binding one after the restore does not revive it. */
function recordTextures() {
  let handles = new WeakMap<object, 'created' | 'bound'>();
  return {
    create(texture: object) { handles.set(texture, 'created'); },
    bind(texture: unknown) { if (handles.has(texture as object)) handles.set(texture as object, 'bound'); },
    remove(texture: unknown) { handles.delete(texture as object); },
    isTexture: (texture: unknown) => handles.get(texture as object) === 'bound',
    lose() { handles = new WeakMap(); },
  };
}

/**
 * The context's generations: a loss ends one and the restore another, since what a lost context hands out is as
 * dead as what it held. Each handle the recorder mints is of the generation it was minted in, and one of an earlier
 * generation is dead. Each of `states` is dropped as a generation ends. Listening from the recorder's creation, it
 * hears an event before any renderer does, so `isLost` is current when a renderer's handler asks.
 */
function watchGenerations(canvas: EventTarget, states: readonly { lose(): void }[]) {
  let current = 0;
  let lost = false;
  const born = new WeakMap<object, number>();
  for (const [event, nowLost] of [['webglcontextlost', true], ['webglcontextrestored', false]] as const) {
    canvas.addEventListener(event, () => {
      lost = nowLost;
      current++;
      for (const state of states) state.lose();
    });
  }
  return {
    mint(handle: object) { born.set(handle, current); },
    /** Whether `value` is a handle the recorder minted in an earlier generation. One it never minted, as a test may
     *  pass, is alive. */
    isDead(value: unknown): boolean {
      const generation = typeof value === 'object' && value !== null ? born.get(value) : undefined;
      return generation !== undefined && generation !== current;
    },
    /** What `isContextLost()` answers: true from the loss to the restore. */
    isLost: () => lost,
  };
}

/** What a call given a dead handle answers, as WebGL answers it: it does nothing else. */
const DEAD_ANSWERS: Readonly<Record<string, unknown>> = {
  getUniformLocation: null, getAttribLocation: -1,
  isTexture: false, isProgram: false, isShader: false, isBuffer: false, isFramebuffer: false,
  isRenderbuffer: false, isVertexArray: false,
};

function recordedContext(data: Readonly<Record<string, unknown>>, handler: (name: string) => unknown) {
  return new Proxy(
    {},
    {
      get(target, prop: string | symbol) {
        if (typeof prop !== 'string' || NOT_METHODS.has(prop)) return undefined;
        if (Object.hasOwn(target, prop)) return getOwn(target, prop);
        if (Object.hasOwn(data, prop)) return getOwn(data, prop);
        if (Object.hasOwn(GL_CONSTANTS, prop)) return GL_CONSTANTS[prop];
        if (/^[A-Z_0-9]+$/.test(prop)) return 0; // unknown all-caps constant → 0
        return handler(prop);
      },
    },
  ) as unknown as WebGL2RenderingContext;

}

/** A WebGL2 stand-in that records every call and draws nothing. */
export function createGLRecorder(options: GLRecorderOptions = {}): GLRecorder {
  const calls: GLCall[] = [];
  const framebuffers = recordFramebuffers();
  const attributes = recordAttributes();
  const vertices = recordVertexState((program) => attributes.inputs(program));
  // Not `calls.length`, which a reset rewinds: handles minted after it would equal earlier ones.
  let minted = 0;
  const textures = recordTextures();
  const uniforms = recordUniforms(() => minted++);
  const {
    drawingBufferWidth = 800,
    drawingBufferHeight = 600,
    contextAttributes = { stencil: true },
  } = options;

  const canvas = Object.assign(new EventTarget(), { width: drawingBufferWidth, height: drawingBufferHeight });
  const generations = watchGenerations(canvas, [textures, framebuffers, vertices, attributes, uniforms]);
  // Context properties must resolve to data through the proxy.
  const DATA_PROPERTIES: Readonly<Record<string, unknown>> = {
    get drawingBufferWidth() { return canvas.width; },
    get drawingBufferHeight() { return canvas.height; },
    drawingBufferColorSpace: 'srgb',
    unpackColorSpace: 'srgb',
    drawingBufferFormat: 0x8058,
    // An event target, so a renderer watches it for context loss and a test can dispatch one.
    canvas,
  };

  /** What the call does to the recorded state, and what it answers. */
  const apply = (name: string, args: readonly unknown[]): unknown => {
    let result: unknown = undefined;
    switch (name) {
      case 'createShader':
      case 'createProgram':
      case 'createBuffer':
      case 'createVertexArray':
      case 'createTexture':
      case 'createFramebuffer':
      case 'createRenderbuffer':
        result = syntheticHandle(name, minted++);
        generations.mint(result as object);
        if (name === 'createTexture') textures.create(result as object);
        if (name === 'createShader') attributes.createShader(result as object, args[0]);
        break;
      case 'bindTexture':
        textures.bind(args[1]);
        break;
      case 'deleteTexture':
        textures.remove(args[0]);
        break;
      case 'isTexture':
        result = textures.isTexture(args[0]);
        break;
      case 'deleteProgram':
        attributes.remove(args[0]);
        uniforms.remove(args[0]);
        break;
      case 'shaderSource':
        attributes.shaderSource(args[0] as object, String(args[1]));
        break;
      case 'compileShader':
        attributes.compileShader(args[0] as object);
        break;
      case 'attachShader':
        attributes.attach(args[0], args[1] as object);
        break;
      case 'detachShader':
        attributes.detach(args[0], args[1] as object);
        break;
      case 'bindAttribLocation':
        attributes.bind(args[0], args[2] as string, args[1] as number);
        break;
      case 'linkProgram':
        attributes.link(args[0]);
        uniforms.link(args[0]);
        break;
      case 'getAttribLocation':
        result = attributes.location(args[0], args[1] as string);
        break;
      case 'getUniformLocation':
        result = uniforms.location(args[0], args[1] as string);
        break;
      case 'isContextLost':
        result = generations.isLost();
        break;
      case 'getActiveUniform':
        result = options.activeUniforms?.at(args[1] as number) ?? null;
        break;
      case 'getProgramParameter':
        result = args[1] === GL_CONSTANTS.ACTIVE_UNIFORMS ? options.activeUniforms?.length ?? 0 : true;
        break;
      case 'getShaderParameter':
        result = true;
        break;
      case 'getShaderInfoLog':
      case 'getProgramInfoLog':
        result = '';
        break;
      case 'bindFramebuffer':
        framebuffers.bind(args[0], args[1]);
        break;
      case 'deleteFramebuffer':
        framebuffers.remove(args[0]);
        break;
      case 'getParameter':
        result = args[0] === GL_CONSTANTS.CURRENT_PROGRAM ? vertices.currentProgram() : framebuffers.parameter(args[0]);
        break;
      case 'getContextAttributes':
        result = { ...contextAttributes };
        break;
      case 'getError':
        result = 0;
        break;
      default:
        result = undefined;
    }
    return result;
  };

  const handler = (name: string) => (...args: unknown[]) => {
    // A call given a handle from before a loss or restore changes nothing.
    const dead = args.some(generations.isDead);
    const result = dead ? getOwn(DEAD_ANSWERS, name) : apply(name, args);
    if (calls.length === 0) vertices.clearLog();
    const call = { name, args: args.map(recordedArg), result };
    if (!dead) vertices.record(call);
    calls.push(call);
    return result;
  };

  return {
    gl: recordedContext(DATA_PROPERTIES, handler),
    calls,
    reset() {
      calls.length = 0;
      vertices.clearLog();
    },
  };
}

/** The GL program and uniform locations behind a renderer program, for a
 *  test matching them against recorded calls. */
export { glProgramHandle, glUniformLocation } from '../gpu/webgl/GlProgram';

/** A paint kind's texture calls over recorded `gl`, as the renderer binds them, for a test driving a kind's
 *  `bind` without a renderer. */
export function recordedPaintTextures(gl: WebGL2RenderingContext): Pick<PaintBindContext, 'createTexture' | 'deleteTexture'> {
  return paintTextures(webglDevice(gl));
}
