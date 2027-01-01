/**
 * How far a coordinate can land from where it was written: `trimNumber` keeps six decimals, a path holds float32,
 * and a `matrix(…)` has its coefficients rounded, which moves a point by as much as the coordinates they multiply.
 */
import type { Rect } from '@weasel-js/geom';
import { coefficientSlack, needsFullPrecision } from './transform';
import type { Matrix } from '../types';

/** Two numbers rounded to six decimals each. */
const PLACES = 1e-6;
/** The spacing of float32 values, as a share of the one it holds. */
const FLOAT32 = 2 ** -23;

/** A distance along each axis of the document. */
export interface AxisSlack { x: number; y: number }

/** The slack of a number of size `v` written and stored, with nothing applied to it. */
const storedSlack = (v: number): number => PLACES + FLOAT32 * Math.abs(v);

/** How far apart two readings of a point of `box` can be along each axis: `box` in the document, or, under `frame`, in
 *  the coordinates that maps into it. */
export function writtenSlack(box: Rect, frame?: Matrix | null): AxisSlack {
  const lx = Math.max(Math.abs(box.x), Math.abs(box.x + box.width));
  const ly = Math.max(Math.abs(box.y), Math.abs(box.y + box.height));
  if (!frame) return { x: storedSlack(lx), y: storedSlack(ly) };
  const [a, b, c, d, e, f] = frame;
  const full = needsFullPrecision(frame);
  const axis = (p: number, q: number, move: number): number => storedSlack(Math.abs(p) * lx + Math.abs(q) * ly + Math.abs(move))
    + ((full ? 0 : coefficientSlack(p)) + Math.abs(p) * FLOAT32) * lx + ((full ? 0 : coefficientSlack(q)) + Math.abs(q) * FLOAT32) * ly
    + (Math.abs(p) + Math.abs(q)) * PLACES;
  return { x: axis(a, c, e), y: axis(b, d, f) };
}
