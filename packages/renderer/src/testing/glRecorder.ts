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
import { watchGenerations } from './contextGenerations';
import { GL_CONSTANTS } from './glConstants';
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
        attributes.remove(args[0], vertices.currentProgram());
        uniforms.remove(args[0]);
        generations.kill(args[0]);
        break;
      case 'useProgram':
        attributes.use();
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
    // A call given a deleted program, or a handle from before a loss or restore, changes nothing.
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
