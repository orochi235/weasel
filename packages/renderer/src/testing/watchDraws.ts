import { DRAW_CALLS, drawsAnything } from './recordedVertices';

/** What a watched context's draws did so far. */
export interface WatchedDraws {
  /** Which of the watched programs a draw ran. */
  readonly programs: ReadonlySet<unknown>;
  /** How many draws marked even-odd parity in the stencil: inverted it wherever they cover, whatever it held. */
  readonly parityMarks: number;
}

/** Whether `gl` draws now as `drawParityMask` does. A trimmed stroke's mark replaces, and its cover tests the mark. */
function marksParity(gl: WebGL2RenderingContext): boolean {
  return gl.getParameter(gl.STENCIL_TEST) === true
    && gl.getParameter(gl.STENCIL_FUNC) === gl.ALWAYS
    && gl.getParameter(gl.STENCIL_PASS_DEPTH_PASS) === gl.INVERT;
}

/** Watch every draw `gl` makes from here on, for the ones that run any of `programs`. */
export function watchDraws(gl: WebGL2RenderingContext, programs: readonly unknown[]): WatchedDraws {
  const drawn = { programs: new Set<unknown>(), parityMarks: 0 };
  const select = gl.useProgram.bind(gl);
  let current: WebGLProgram | null = null;
  gl.useProgram = (p) => { current = p; select(p); };
  for (const name of DRAW_CALLS) {
    const call = (Reflect.get(gl, name) as (...args: unknown[]) => void).bind(gl);
    Object.defineProperty(gl, name, {
      value: (...args: unknown[]) => {
        if (drawsAnything(name, args)) {
          if (programs.includes(current)) drawn.programs.add(current);
          if (marksParity(gl)) drawn.parityMarks++;
        }
        call(...args);
      },
    });
  }
  return drawn;
}
