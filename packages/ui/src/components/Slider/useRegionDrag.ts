import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { openPointerSession, swallowNextClick, type PointerSession } from '@weasel-js/routing';
import { useKitSetting } from '@weasel-js/react';
import type { SliderGeometry } from './sliderGeometry';
import type { SliderProps, Thumb } from './types';
import type { useScale } from './useSpan';
import { useLatestHandlers } from './useLatestHandlers';
import { isPrimaryPress, pastDragThreshold } from '@weasel-js/gestures';
import { sameThumbValues } from './tagged';
import { stopShifted } from './thumbDragValues';
import { boundedReach, pairBounds, regionLimits, regionReach, shiftedPair, type PairSpan, type RegionPair } from './regionPlace';
import { useRecountWatch } from './useRecountWatch';

/** What a region drag reads: the thumbs and their handlers, the span, and the map and geometry a pointer goes through. */
export interface RegionDragArgs<T extends Thumb> {
  props: Pick<SliderProps<T>, 'thumbs' | 'onInput' | 'onChange' | 'onCancel' | 'constraint' | 'step'>;
  min: number;
  max: number;
  scale: Pick<ReturnType<typeof useScale>, 'valueToFraction' | 'fractionToValue' | 'snap'>;
  geometry: SliderGeometry;
  /** Whether another of the slider's drags holds it, so a press here is a second finger and starts nothing. */
  busy: () => boolean;
}

/** The press handler for region `index`: dragged, it moves the thumbs either side of it by the same track distance. An
 *  end region has a track end for one side, and does not move. `held` says whether a region drag is running, and
 *  `cancel` ends one as canceled. */
export function useRegionDrag<T extends Thumb>({ props, min, max, scale, geometry, busy }: RegionDragArgs<T>) {
  const { onInput, onChange, onCancel } = useLatestHandlers(props);
  const { valueToFraction, fractionToValue, snap } = scale;
  const dragPx = useKitSetting('gestures.dragPx');
  const sessionRef = useRef<PointerSession | null>(null);
  const recount = useRecountWatch(props.thumbs.length);
  useEffect(() => () => { sessionRef.current?.cancel(); }, []);

  const held = (): boolean => sessionRef.current?.active === true;
  const down = (index: number) => (e: ReactPointerEvent) => {
    if (!isPrimaryPress(e) || held() || busy()) return;
    const { thumbs } = props;
    if (index === 0 || index >= thumbs.length) return;
    const start = geometry.measure(e.clientX, e.clientY);
    if (!start) return;
    const f = thumbs.map(t => valueToFraction(t.value));
    const limits = regionLimits(thumbs, index, f, valueToFraction, min, max, props.constraint === 'ordered' ? { step: props.step } : null);
    const pair = [index - 1, index] as const;
    const span: PairSpan = { min, max, toFraction: valueToFraction, toValue: fractionToValue };
    const bounded = thumbs[pair[0]].bounds !== undefined || thumbs[pair[1]].bounds !== undefined;
    const fPair: [number, number] = [f[pair[0]]!, f[pair[1]]!];
    const reach = regionReach(limits, fPair);
    const [lo, hi] = bounded ? boundedReach(thumbs, pair, fPair, reach, span) : reach;
    const press = { clientX: e.clientX, clientY: e.clientY };
    let latest: T[] | null = null;
    // A thumb list that changes length under the drag loses it: the drag only says it was canceled, as its start
    // would undo the change.
    const live = recount.watch();
    // Each of the two lands where a dragged thumb could, held inside the reach they share.
    // `pull`: how near a magnetic stop pulls, as a track fraction; 0 when the pointer passes stops by.
    const placed = (at: number, pull: number): number[] => {
      if (snap.strict) {
        // Each thumb inside its own limits: stops unevenly spaced move the two by different track distances.
        const fits = (vs: readonly number[]) => {
          const own = bounded ? pairBounds(thumbs, pair, vs, span) : null;
          return vs.every((v, j) => {
            const at = valueToFraction(v);
            const [blo, bhi] = own?.[j] ?? [-Infinity, Infinity];
            return at >= Math.max(limits[j]![0], blo) - 1e-9 && at <= Math.min(limits[j]![1], bhi) + 1e-9;
          });
        };
        return stopShifted(pair.map(i => thumbs[i].value), start.gRaw, at, snap.stops, valueToFraction, fits);
      }
      const region: RegionPair = {
        values: [thumbs[pair[0]].value, thumbs[pair[1]].value], f: fPair, lo, hi,
        toFraction: valueToFraction, toValue: fractionToValue,
      };
      return shiftedPair(region, at - start.gRaw, { ...snap, pull });
    };
    const moved = (at: number | null, pull = 0): T[] => {
      const values = at === null ? null : placed(at, pull);
      return thumbs.map((t, i) => (values && (i === pair[0] || i === pair[1]) ? { ...t, value: values[i - pair[0]]! } : { ...t }));
    };

    const region = e.currentTarget;
    // No capture: a region draws content of its own, and capture would retarget pointerup and kill the click on it.
    sessionRef.current = openPointerSession(region, e, {
      onMove: (ev) => {
        if (live.lost || (!latest && !pastDragThreshold(press, ev, dragPx))) return;
        const m = geometry.measure(ev.clientX, ev.clientY);
        if (!m) return;
        latest = moved(m.gRaw, ev.altKey ? 0 : snap.pullPx / m.length);
        onInput(latest);
      },
      onEnd: () => {
        sessionRef.current = null;
        recount.unwatch();
        // A press that became a drag is not also a click on what the region drew.
        if (latest) swallowNextClick(region);
        if (!latest) return;
        if (live.lost) { onCancel(); return; }
        if (!sameThumbValues(latest, thumbs)) { onChange(latest); return; }
        // Released where it began after a preview: a cancel, so a consumer holding the preview open hears its end.
        onInput(moved(null));
        onCancel();
      },
      onCancel: () => {
        sessionRef.current = null;
        recount.unwatch();
        if (!latest) return;
        if (live.lost) { onCancel(); return; }
        onInput(moved(null));
        onCancel();
      },
    }, { capture: false });
  };
  return { down, held, cancel: () => sessionRef.current?.cancel() };
}
