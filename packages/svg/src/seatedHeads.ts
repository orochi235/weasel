/**
 * A stroke's start and end heads seated as the kit seats them: the shaft cut
 * back by each head's inset, and the head's back on the cut end, pointing
 * along the shaft there. SVG points a marker along the path at its end, so a
 * shaft cut back and a marker whose reference point is moved back by the same
 * inset ({@link ./markerDefs}) draw exactly that.
 */

import type { Path } from '@weasel-js/core';
import { drawsAsGroup, paintOnWhole } from './openSubpathFill';
import { seatCutOf } from './seatCut';
import type { SvgGroupNode, SvgPathNode } from './types';

/** Which ends of a path element were cut back for a seated head, the directions the cut shaft leaves along
 *  there (`SeatCut`), and the path as authored. */
export interface Seat {
  start: boolean;
  end: boolean;
  startShaft?: number;
  endShaft?: number;
  authored: Path;
  /** The mid markers are drawn along the line as authored, by a path written after the cut shaft. */
  midApart?: true;
}

/** A path element whose shaft was cut back; only the serializer makes one. */
export type SeatedPathNode = SvgPathNode & { seat?: Seat };

const NONE = { kind: 'none' } as const;

/**
 * `drawn`, one element as SVG draws a path node, with its stroke cut back for
 * the heads that seat. A cut element that also fills splits into the fill,
 * whole, and the cut stroke over it. A cut shaft's mid markers are drawn
 * along the line as authored (`Seat.midApart`). One already cut is returned
 * as it is.
 */
export function withSeatedHeads(drawn: SeatedPathNode): SeatedPathNode | SvgGroupNode {
  if (drawn.seat) return drawn;
  const cut = drawn.stroke && seatCutOf(drawn.path, drawn.stroke);
  // Heads that eat the whole line are drawn by the stroke's outline (`headsEatShaft`).
  if (!cut?.path) return drawn;
  const { path: _cut, ...ends } = cut;
  // The kit puts mid markers on the line as authored, so a corner the cut takes keeps its marker.
  const mid = drawn.stroke!.markerMid !== undefined;
  const seat: Seat = { ...ends, authored: drawn.path, ...(mid ? { midApart: true as const } : {}) };
  // A box-relative stroke paint stays on the line as authored, which the cut shaft's box is not.
  const paint = paintOnWhole(drawn.stroke!.paint, drawn.path);
  const stroke = paint === drawn.stroke!.paint ? drawn.stroke! : { ...drawn.stroke!, paint };
  if (drawn.fill.kind === 'none') return { ...drawn, path: cut.path, stroke, seat };
  const shaft: SeatedPathNode = { kind: 'path', path: cut.path, fill: NONE, stroke, seat };
  return drawsAsGroup(drawn, [{ kind: 'path', path: drawn.path, fill: drawn.fill }, shaft]);
}
