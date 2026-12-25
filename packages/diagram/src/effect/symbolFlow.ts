/** A branch symbol turned to run down a column: drawn as it runs along a row,
 *  then mirrored across its diagonal, so what entered on the left enters at
 *  the top and what left on the right leaves at the bottom. */
import { pathFromD, pathToD, transformPath, type Affine } from '@weasel-js/geom';
import type { DataMark } from '../marks';
import type { Outline } from '../outline';
import { turnedOutline } from '../outlines/table';
import type { PortAnchor, PortSpec } from '../types';
import type { BranchNode, BranchSymbol, RowOptions } from './symbolParts';

const DIAGONAL: Affine = [0, 1, 1, 0, 0, 0];

const anchor = (at: PortAnchor): PortAnchor => ({ u: at.v, v: at.u });
const vec = (p: { x: number; y: number }) => ({ x: p.y, y: p.x });

/** Path data in the unit square, mirrored across its diagonal. */
export const transposeD = (d: string): string => pathToD(transformPath(pathFromD(d), DIAGONAL));

/** A named outline turns by name, so its content box and its sizing for content turn with it. Every name
 *  turns, a built-in that is its own mirror image included: a registration may shadow any name, and
 *  the turned name resolves through it when painted. */
function outline(o: Outline): Outline {
  return typeof o === 'string' ? turnedOutline(o) : transformPath(o, DIAGONAL);
}

function port(p: PortSpec): PortSpec {
  const out: PortSpec = { ...p, at: anchor(p.at) };
  if (p.sites !== undefined) {
    out.sites = p.sites.map((s) => ({ ...s, ...anchor(s), ...(s.normal ? { normal: vec(s.normal) } : {}) }));
  }
  if (p.normal) out.normal = vec(p.normal);
  return out;
}

function mark(m: DataMark): DataMark {
  if ('d' in m) return { ...m, d: transposeD(m.d) };
  return {
    ...m,
    at: anchor(m.at),
    ...(m.self !== undefined ? { self: anchor(m.self) } : {}),
    ...(m.offset !== undefined ? { offset: vec(m.offset) } : {}),
  };
}

function transpose(node: BranchNode): BranchNode {
  const { width, height, ...rest } = node;
  return {
    ...rest,
    ...(node.outline !== undefined ? { outline: outline(node.outline) } : {}),
    ...(node.ports !== undefined ? { ports: node.ports.map(port) } : {}),
    ...(node.marks !== undefined ? { marks: node.marks.map(mark) } : {}),
    ...(height !== undefined ? { width: height } : {}),
    ...(width !== undefined ? { height: width } : {}),
  };
}

/** `symbol`, following `options.direction`: under `'down'` it is drawn along a
 *  row with control on the top for `controlSide: 'left'` and the bottom for
 *  `'right'`, then turned. */
export const flowing = (symbol: BranchSymbol): BranchSymbol => (stage, pipeline, options) => {
  if (options?.direction !== 'down') return symbol(stage, pipeline, options);
  const row: RowOptions = {
    ...options, direction: 'right', controlSide: options.controlSide === 'right' ? 'bottom' : 'top', turned: true,
  };
  return transpose(symbol(stage, pipeline, row));
};
