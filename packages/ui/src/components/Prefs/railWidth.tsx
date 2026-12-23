import { useLayoutEffect, useRef, useState } from 'react';
import { watchResize } from '@weasel-js/react';
import { useInlineDirection } from '../Along/useRowRun';
import { ResizeHandle } from '../ResizeHandle';
import s from './Prefs.module.css';

/** The rail's width before a drag; the stylesheet's fallback for `--wzl-prefs-rail-width`. */
const RAIL_WIDTH = 176;
const RAIL_MIN = 120;
const RAIL_MAX = 360;

/** What {@link useRailWidth} answers. */
export interface RailWidth {
  /** The width asked for, which a narrow layout may not draw whole. Unset, the stylesheet's. */
  value: number | undefined;
  onInput: (width: number) => void;
  onChange: (width: number) => void;
  onCancel: () => void;
}

/** The rail's width: the drag under way, else what the last one settled on since the owner's `kept` changed, else
 *  `kept`. */
export function useRailWidth(kept: number | undefined, onChange: ((width: number) => void) | undefined): RailWidth {
  const [live, setLive] = useState<number | null>(null);
  const [settled, setSettled] = useState<number | null>(null);
  const [seen, setSeen] = useState(kept);
  if (!Object.is(seen, kept)) {
    setSeen(kept);
    setLive(null);
    setSettled(null);
  }
  return {
    value: live ?? settled ?? kept,
    onInput: setLive,
    onChange: (next) => {
      setLive(null);
      setSettled(next);
      onChange?.(next);
    },
    // A drag starts from the width drawn, so one given up goes back to the width asked for and not to its start.
    onCancel: () => setLive(null),
  };
}

/** The handle between a rail and its pane. It runs from the width drawn to the widest the layout allows, so it stops
 *  where the divider does. */
export function RailResizer({ width }: { width: RailWidth }) {
  const [cap, setCap] = useState(Infinity);
  const probe = useRef<HTMLDivElement | null>(null);
  const rtl = useInlineDirection(probe) === 'rtl';
  useLayoutEffect(() => {
    const el = probe.current;
    if (el === null) return undefined;
    const read = (): void => {
      // The used width, which is no number where nothing is laid out.
      const px = parseFloat(getComputedStyle(el).width);
      setCap(Number.isNaN(px) ? Infinity : Math.floor(px));
    };
    read();
    return watchResize(el, read);
  }, []);
  const max = Math.min(RAIL_MAX, cap);
  const min = Math.min(RAIL_MIN, max);
  return (
    <>
      <div ref={probe} className={s.railCap} aria-hidden="true" />
      <ResizeHandle
        value={Math.max(min, Math.min(max, width.value ?? RAIL_WIDTH))}
        min={min}
        max={max}
        invert={rtl}
        onInput={width.onInput}
        onChange={width.onChange}
        onCancel={width.onCancel}
        aria-label="Resize sections"
      />
    </>
  );
}
