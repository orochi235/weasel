import { editRun, swallowNextClick, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { boundedReach, pairBounds, regionLimits, regionReach, shiftedPair, type PairSpan, type RegionPair } from './regionPlace';
import type { SliderPress } from './sliderDrags';
import { dragSpanOf, trackPointer } from './thumbDrags';
import { staysOrdered, stopShifted } from './thumbDragValues';
import { thumbsPart } from './thumbParts';
import type { Thumb } from './types';

/** Drags the region `index`: the thumbs either side of it, by the same track distance. Null for an end region, which has
 *  a track end for one side and does not move, and while the slider takes no edit. */
export function regionRun<T extends Thumb>(press: ControlPress, at: SliderPress<T>, index: number): ControlDragRun | null {
  const { props, geometry, span: { min, max }, scale: { valueToFraction, fractionToValue, snap } } = at;
  const { thumbs } = props;
  if (index === 0 || index >= thumbs.length) return null;
  const f = thumbs.map(t => valueToFraction(t.value));
  // Followed from the press, read about the region's middle.
  const pointer = trackPointer(geometry, press.at, (f[index - 1]! + f[index]!) / 2);
  if (!pointer) return null;
  const start = pointer.start;
  const edit = at.edits.begin(thumbsPart(thumbs, [index - 1, index]));
  if (!edit) return null;
  const dragSpan = dragSpanOf(at);
  const limits = regionLimits(thumbs, index, f, valueToFraction, dragSpan);
  const pair = [index - 1, index] as const;
  const span: PairSpan = { min, max, toFraction: valueToFraction, toValue: fractionToValue, view: dragSpan.view };
  const bounded = thumbs[pair[0]].bounds !== undefined || thumbs[pair[1]].bounds !== undefined;
  const fPair: [number, number] = [f[pair[0]]!, f[pair[1]]!];
  const reach = regionReach(limits, fPair);
  const [lo, hi] = bounded ? boundedReach(thumbs, pair, fPair, reach, span) : reach;
  // Each of the two lands where a dragged thumb could, held inside the reach they share.
  // `pull`: how near a magnetic stop pulls, as a track fraction; 0 when the pointer passes stops by.
  const placed = (to: number, pull: number): number[] => {
    if (snap.strict) {
      const from = pair.map(i => thumbs[i].value);
      // Each thumb inside its own limits: stops unevenly spaced move the two by different track distances.
      const fits = (vs: readonly number[]) => {
        if (dragSpan.ordered && !staysOrdered(from, vs)) return false;
        const own = bounded ? pairBounds(thumbs, pair, vs, span) : null;
        return vs.every((v, j) => {
          const place = valueToFraction(v);
          const [blo, bhi] = own?.[j] ?? [-Infinity, Infinity];
          return place >= Math.max(limits[j]![0], blo) - 1e-9 && place <= Math.min(limits[j]![1], bhi) + 1e-9;
        });
      };
      return stopShifted(from, start.gRaw, to, snap.stops, valueToFraction, fits);
    }
    const region: RegionPair = {
      values: [thumbs[pair[0]].value, thumbs[pair[1]].value], f: fPair, lo, hi,
      toFraction: valueToFraction, toValue: fractionToValue,
    };
    return shiftedPair(region, to - start.gRaw, { ...snap, pull });
  };
  const run = editRun(edit, (to, { modifiers }): number[] | null => {
    const m = pointer.move(to.x, to.y);
    return m && placed(m.gRaw, modifiers.alt ? 0 : snap.pullPx / m.length);
  });
  return {
    ...run,
    end(how, release, why) {
      const track = at.trackRef.current;
      // A press that became a drag is not also a click on what the region drew.
      if (how === 'commit' && track) swallowNextClick(track);
      run.end(how, release, why);
    },
  };
}
