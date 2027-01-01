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
  rangeRun: (edge: RangeEdge, place: (x: number, alt: boolean) => RangeEdit<T> | null) => ControlDragRun | null;
  rawUnitAt: (x: number) => number;
  pointerUnit: (x: number, alt: boolean, offset: number) => number;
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
    let bounds = liveLimits.current;
    let rescale = edgeRescale({ ...edgeProps, edge, limits: bounds });
    return rangeRun(edge, (clientX, alt) => {
      const latest = liveLimits.current;
      if (bounds?.[0] !== latest?.[0] || bounds?.[1] !== latest?.[1]) {
        bounds = latest;
        rescale = edgeRescale({ ...edgeProps, edge, limits: bounds });
      }
      return rescale.fit(clientX === press.at.x ? start : pointerUnit(clientX, alt, offset));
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
