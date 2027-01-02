import { editRun, swallowNextClick, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { pairBounds, regionLimits, shiftedPair, type PairSpan, type RegionPair } from './regionPlace';
import type { SliderPress } from './sliderDrags';
import { dragSpanOf, trackPointer } from './thumbDrags';
import { staysOrdered, stopShifted } from './thumbDragValues';
import { heldList, thumbsPart } from './thumbParts';
import { markPressed } from '../InlineRange/pressedRanges';
import type { Thumb } from './types';

/** Drags the region `index`: the thumbs either side of it, by the same track distance. Null for an end region, which has
 *  a track end for one side and does not move, and while the slider takes no edit. `latest` is the slider's props since
 *  the press: each move reads the list as it is now, the held two at the values they started from, so a neighbor moved,
 *  a thumb inserted, or bounds changed mid-drag hold them as they would a fresh drag. */
export function regionRun<T extends Thumb>(press: ControlPress, at: SliderPress<T>, latest: () => SliderPress<T>['props'], index: number): ControlDragRun | null {
  const { props, geometry, span: { min, max }, scale: { valueToFraction, fractionToValue, snap } } = at;
  const { thumbs } = props;
  if (index === 0 || index >= thumbs.length) return null;
  // Followed from the press, read about the region's middle.
  const pointer = trackPointer(geometry, press.at, (valueToFraction(thumbs[index - 1]!.value) + valueToFraction(thumbs[index]!.value)) / 2);
  if (!pointer) return null;
  const start = pointer.start;
  const indices = [index - 1, index];
  const edit = at.edits.begin(thumbsPart(thumbs, indices));
  if (!edit) return null;
  const pressed = at.trackRef.current;
  if (pressed) markPressed(pressed, true);
  const held = heldList(thumbs, indices);
  const dragSpan = dragSpanOf(at);
  const span: PairSpan = { min, max, toFraction: valueToFraction, toValue: fractionToValue, view: dragSpan.view, range: snap.range };
  // Each of the two lands where a dragged thumb could, held inside the reach they share.
  // `pull`: how near a magnetic stop pulls, as a track fraction; 0 when the pointer passes stops by.
  const placed = (to: number, pull: number): number[] | null => {
    const now = held(latest().thumbs, edit.from);
    if (!now) return null;
    const { list, at: [a, b] } = now;
    const pair = [a!, b!] as const;
    const f = list.map((t) => valueToFraction(t.value));
    const limits = regionLimits(list, pair, f, valueToFraction, dragSpan);
    const bounded = list[a!]!.bounds !== undefined || list[b!]!.bounds !== undefined;
    const from = pair.map((i) => list[i]!.value);
    if (snap.strict) {
      // Each thumb inside its own limits: stops unevenly spaced move the two by different track distances.
      const fits = (vs: readonly number[]) => {
        if (dragSpan.ordered && !staysOrdered(from, vs)) return false;
        const own = bounded ? pairBounds(list, pair, vs, span) : null;
        return vs.every((v, j) => {
          const place = valueToFraction(v);
          const [blo, bhi] = own?.[j] ?? [-Infinity, Infinity];
          return place >= Math.max(limits[j]![0], blo) - 1e-9 && place <= Math.min(limits[j]![1], bhi) + 1e-9;
        });
      };
      return stopShifted(from, start.gRaw, to, snap.stops, valueToFraction, fits);
    }
    const region: RegionPair<T> = {
      thumbs: list, pair, values: [from[0]!, from[1]!], f: [f[a!]!, f[b!]!], limits, bounded, ordered: dragSpan.ordered, span,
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
      if (pressed) markPressed(pressed, false);
      const track = at.trackRef.current;
      // A press that became a drag is not also a click on what the region drew.
      if (how === 'commit' && track) swallowNextClick(track, { pointerId: press.event.pointerId });
      run.end(how, release, why);
    },
  };
}
