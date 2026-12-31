import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Point, TrackRun } from '@weasel-js/geom';
import { accumulatedTransformOf } from '@weasel-js/gestures';
import { useLatest, useListenOn } from '@weasel-js/react';
import { nearestPortalHost, useAssignedPortalContainer } from '../../../overlays/portalHost';
import { watchStyled } from '../../../watchStyled';
import { outwardAt, sideOf, type BarSide } from '../menus/barSide';

/** `v`, a direction in `el`'s own px, as `container` lays it out: what turns both of them turns neither. */
function directionIn(container: Element, el: Element, v: Point): Point {
  const [a, b, c, d] = accumulatedTransformOf(el);
  const [e, f, g, h] = accumulatedTransformOf(container);
  const x = a * v.x + c * v.y;
  const y = b * v.x + d * v.y;
  const across = Math.sign(e * h - f * g);
  return across === 0 ? v : { x: across * (h * x - g * y), y: across * (e * y - f * x) };
}

/**
 * The side a popover opens on from each fraction in `spots` of `run`, laid out in `root`: the run's outward normal as
 * seen from where overlays portal, so a rotated or mirrored host turns it. Read after each commit, when an attribute
 * changes on `root` or an ancestor, and when a transition or animation on one ends.
 */
export function useRunSides(root: RefObject<HTMLElement | null>, run: TrackRun, spots: readonly number[]): readonly BarSide[] {
  const assigned = useAssignedPortalContainer();
  const plain = spots.map((at) => sideOf(outwardAt(run, at)));
  const [sides, setSides] = useState<readonly BarSide[]>(plain);
  const read = useLatest((el: HTMLElement) => {
    const container = (assigned === undefined ? nearestPortalHost(el) : assigned) ?? el.ownerDocument.body;
    const next = spots.map((at) => sideOf(directionIn(container, el, outwardAt(run, at))));
    setSides((prev) => (prev.length === next.length && prev.every((side, i) => side === next[i]) ? prev : next));
  });
  useLayoutEffect(() => {
    if (root.current !== null) read.current(root.current);
  });
  useListenOn(root, (el) => {
    const now = (): void => read.current(el);
    const settled = (e: Event): void => {
      if (e.target instanceof Node && e.target.contains(el)) now();
    };
    const unstyled = watchStyled(el, now);
    const doc = el.ownerDocument;
    doc.addEventListener('transitionend', settled);
    doc.addEventListener('animationend', settled);
    return () => {
      unstyled();
      doc.removeEventListener('transitionend', settled);
      doc.removeEventListener('animationend', settled);
    };
  });
  return plain.map((side, i) => sides[i] ?? side);
}
