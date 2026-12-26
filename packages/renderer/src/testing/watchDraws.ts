import { DRAW_CALLS, drawsAnything } from './recordedVertices';

/** What a watched context's draws did so far. */
export interface WatchedDraws {
  /** Which of the watched programs a draw ran. */
  readonly programs: ReadonlySet<unknown>;
}

/** Watch every draw `gl` makes from here on, for the ones that run any of `programs`. */
export function watchDraws(gl: WebGL2RenderingContext, programs: readonly unknown[]): WatchedDraws {
  const drawn = { programs: new Set<unknown>() };
  const select = gl.useProgram.bind(gl);
  let current: WebGLProgram | null = null;
  gl.useProgram = (p) => { current = p; select(p); };
  for (const name of DRAW_CALLS) {
    const call = (Reflect.get(gl, name) as (...args: unknown[]) => void).bind(gl);
    Object.defineProperty(gl, name, {
      value: (...args: unknown[]) => {
        if (drawsAnything(name, args) && programs.includes(current)) drawn.programs.add(current);
        call(...args);
      },
    });
  }
  return drawn;
}
