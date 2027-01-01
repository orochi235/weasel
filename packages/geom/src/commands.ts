/**
 * SVG-style command-stream encoding — the kit's single declaration of the path
 * opcodes.
 *
 * The codes index a `Uint8Array` command stream whose coords live in a
 * parallel float array, so a code declared anywhere but `PATH_COMMANDS` makes
 * every walker that doesn't know it misread the coord stream from that command
 * on — silently, for every path.
 */

/** Opcode table: command code and the float coords it consumes. */
export const PATH_COMMANDS = {
  /** moveTo — opens a new subpath. */
  M: { code: 0, coords: 2 },
  /** Straight segment from the pen to the next coord pair. */
  L: { code: 1, coords: 2 },
  /** Cubic bezier: two control points then the endpoint. */
  C: { code: 2, coords: 6 },
  /** Quadratic bezier: one control point then the endpoint. */
  Q: { code: 3, coords: 4 },
  /** Close the current subpath back to its start, where it leaves the pen.
   *  Consumes no coords. */
  Z: { code: 4, coords: 0 },
} as const;

/** Mnemonic of a declared command (`'M' | 'L' | …`). */
export type PathCommandName = keyof typeof PATH_COMMANDS;
/** Numeric code of a declared command. */
export type PathCommandCode = (typeof PATH_COMMANDS)[PathCommandName]['code'];

/** Command code of `M` (moveTo). */
export const PATH_M = PATH_COMMANDS.M.code;
/** Command code of `L` (lineTo). */
export const PATH_L = PATH_COMMANDS.L.code;
/** Command code of `C` (cubic bezier). */
export const PATH_C = PATH_COMMANDS.C.code;
/** Command code of `Q` (quadratic bezier). */
export const PATH_Q = PATH_COMMANDS.Q.code;
/** Command code of `Z` (close subpath). */
export const PATH_Z = PATH_COMMANDS.Z.code;

/** Float coords consumed by each command, indexed by command code; undefined at a code `PATH_COMMANDS` does not declare. */
export const PATH_CMD_LENGTHS: readonly (number | undefined)[] = buildCmdLengths();

function buildCmdLengths(): number[] {
  const lengths: number[] = [];
  for (const { code, coords } of Object.values(PATH_COMMANDS)) lengths[code] = coords;
  return lengths;
}

/** Float coords consumed by the command with this code; undefined for a code `PATH_COMMANDS` does not declare,
 *  which a byte read from a command stream may be. */
export function pathCommandCoordCount(cmd: PathCommandCode): number;
export function pathCommandCoordCount(cmd: number): number | undefined;
export function pathCommandCoordCount(cmd: number): number | undefined {
  return PATH_CMD_LENGTHS[cmd];
}

/**
 * Visit each command with its coord offset and the pen position BEFORE the
 * command consumes its coords (the segment start). The callback stops the
 * walk by returning `false`. `Z` returns the pen to the subpath's opening `M`.
 *
 * A command following a `Z` without an intervening `M` opens a new subpath at
 * the pen, as does a drawing command no `M` precedes at all. The visitor is
 * told with `opensSubpath`, and has to start its contour at `(penX, penY)`
 * then: there is no `M` to do it. Pass the initial pen in the same frame as
 * the coordinates. For a path’s stored local coordinates, pass `(0, 0)`.
 *
 * A code `PATH_COMMANDS` does not declare throws once the visitor has seen it.
 */
export function forEachSegment(
  commands: ArrayLike<number>,
  coords: ArrayLike<number>,
  visit: (
    cmd: number,
    coordIndex: number,
    penX: number,
    penY: number,
    commandIndex: number,
    opensSubpath: boolean,
  ) => void | boolean,
  start: { readonly x: number; readonly y: number },
): void {
  let ci = 0;
  let px = start.x, py = start.y;
  let startX = px, startY = py;
  let open = false;
  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i];
    const opens = !open && cmd !== PATH_M && cmd !== PATH_Z;
    if (opens) { startX = px; startY = py; }
    open = cmd !== PATH_Z;
    const keepGoing = visit(cmd, ci, px, py, i, opens);
    const len = pathCommandCoordCount(cmd);
    if (len === undefined) throw new Error(`forEachSegment: unknown command code ${cmd}`);
    if (keepGoing === false) return;
    if (len > 0) {
      px = coords[ci + len - 2];
      py = coords[ci + len - 1];
      ci += len;
      if (cmd === PATH_M) { startX = px; startY = py; }
    } else if (cmd === PATH_Z) {
      px = startX; py = startY;
    }
  }
}
