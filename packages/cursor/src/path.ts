import { tokenizePathData } from '@weasel-js/geom';

/** One command of the cursor path dialect, its arguments whole groups of the command's arity. */
export interface CursorPathCommand {
  readonly cmd: 'M' | 'L' | 'A' | 'Z';
  readonly args: readonly number[];
}

const arityOf = (cmd: string): number | undefined => {
  switch (cmd) {
    case 'M':
    case 'L': return 2;
    case 'A': return 7;
    case 'Z': return 0;
    default: return undefined;
  }
};

/**
 * The commands of an authored cursor path: absolute `M`, `L`, circular `A` and `Z`, opening with `M`. Throws on anything else,
 * and wherever SVG would stop drawing partway, so no reader sees geometry another one leaves out.
 */
export function readCursorPath(d: string): readonly CursorPathCommand[] {
  // The tokenizer skips what comes before the first command without marking it.
  if (!/^[\t\n\f\r ]*(?:M|$)/.test(d)) throw new Error(`cursor path does not open with 'M': ${d}`);
  return tokenizePathData(d).map(({ cmd, args, stray }) => {
    const arity = arityOf(cmd);
    if (/[a-z]/.test(cmd)) throw new Error(`cursor path uses a relative command '${cmd}': ${d}`);
    if (arity === undefined) throw new Error(`cursor path uses '${cmd}', outside the M, L, A and Z it can hold: ${d}`);
    if (arity === 0 ? args.length > 0 : args.length === 0 || args.length % arity !== 0) {
      throw new Error(`cursor path '${cmd}' has ${args.length} numbers, which are not whole points: ${d}`);
    }
    if (stray) throw new Error(`cursor path '${cmd}' is followed by a character SVG cannot read: ${d}`);
    // Arcs are circles: no reader bounds an ellipse. A zero radius draws a line; a negative one reads by its size.
    for (let i = 0; cmd === 'A' && i < args.length; i += 7) {
      const rx = Math.abs(args[i]!);
      const ry = Math.abs(args[i + 1]!);
      if (rx !== ry && rx !== 0 && ry !== 0) throw new Error(`cursor path has an elliptical arc (${args[i]} by ${args[i + 1]}): ${d}`);
    }
    return { cmd: cmd as CursorPathCommand['cmd'], args };
  });
}
