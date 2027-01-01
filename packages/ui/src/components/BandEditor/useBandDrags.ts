import { useState, type RefObject } from 'react';
import { isContextPress, isPrimaryPress } from '@weasel-js/gestures';
import type { RangeEdge } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import type { ControlDrag, ControlDragRun, ControlPress } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { BAND_EDITOR } from './bandCommands';
import { edgeRescale, RANGE_EDGE_ATTR, type RangeEdgeHandleProps, type RangeEdit } from './RangeEdgeHandle';

interface BandDragInputs<T> {
  rootRef: RefObject<HTMLDivElement | null>;
  trackRef: RefObject<HTMLDivElement | null>;
  edgeProps: Pick<RangeEdgeHandleProps<T>, 'committed' | 'min' | 'max' | 'limits' | 'scale'>;
  refuses: boolean;
  editing: () => boolean;
  rangeRun: (edge: RangeEdge, place: (from: RangeEdit<T>, x: number, alt: boolean) => RangeEdit<T> | null) => ControlDragRun | null;
  rawUnitAt: (x: number) => number;
  pointerUnit: (x: number, alt: boolean, offset: number, place: (value: number) => number) => number;
  valueAt: (x: number, alt: boolean) => number;
  splitAt: (at: number) => boolean;
}

/** The ruler and range edges take presses on the editor, so removing an edge can end its drag. */
export function useBandDrags<T>({
  rootRef, trackRef, edgeProps, refuses, editing, rangeRun, rawUnitAt, pointerUnit, valueAt, splitAt,
}: BandDragInputs<T>): void {
  const liveLimits = useLatest(edgeProps.limits);
  const beginEdge = useLatest((press: ControlPress): ControlDragRun | null => {
    const mark = press.element.closest(`[${RANGE_EDGE_ATTR}]`);
    if (refuses || editing() || !mark || mark.closest(`[${BAND_EDITOR}]`) !== rootRef.current) return null;
    const edge = mark.getAttribute(RANGE_EDGE_ATTR) as RangeEdge;
    const start = edge === 'min' ? 0 : 1;
    const offset = start - rawUnitAt(press.at.x);
    let last: { from: RangeEdit<T>; limits: typeof edgeProps.limits; rescale: ReturnType<typeof edgeRescale<T>> } | null = null;
    return rangeRun(edge, (from, clientX, alt) => {
      const limits = liveLimits.current;
      if (last?.from !== from || last.limits?.[0] !== limits?.[0] || last.limits?.[1] !== limits?.[1]) {
        const { range: [min, max], bands: committed } = from;
        last = { from, limits, rescale: edgeRescale({ committed, min, max, limits, scale: edgeProps.scale, edge }) };
      }
      const { fit, position } = last.rescale;
      return fit(clientX === press.at.x ? start : pointerUnit(clientX, alt, offset, position));
    });
  });
  const splitRuler = useLatest((at: number): void => {
    if (!refuses && !editing()) splitAt(at);
  });
  const beginRuler = useLatest((press: ControlPress): ControlDragRun | null => {
    if (refuses || editing() || !isPrimaryPress(press.event) || isContextPress(press.event)
      || press.element.closest('[data-band-ruler]') !== trackRef.current
      || press.element.closest(`[${BAND_EDITOR}]`) !== rootRef.current) return null;
    const at = valueAt(press.at.x, press.event.altKey);
    return {
      move() {},
      end(_how, _release, why) {
        if (why === 'click') splitRuler.current(at);
      },
    };
  });
  const [drags] = useState((): ControlDrag[] => [
    { id: 'band.ruler.split', label: 'Split band', opens: 'travel', begin: (press) => beginRuler.current(press) },
    { id: 'band.range.move', label: 'Move range end', opens: 'press', begin: (press) => beginEdge.current(press) },
  ]);
  useControlDrags(rootRef, drags);
}
