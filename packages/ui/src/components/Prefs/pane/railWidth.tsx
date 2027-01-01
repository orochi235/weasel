import { useLayoutEffect, useRef, useState } from 'react';
import { watchResize } from '@weasel-js/react';
import { ResizeHandle } from '../../ResizeHandle';
import s from '../Prefs.module.css';

/** The rail's width before a drag where none is laid out; the stylesheet's fallback for `--wzl-prefs-rail-width`. */
const RAIL_WIDTH = 176;
const RAIL_MIN = 120;
const RAIL_MAX = 360;

/** What {@link useRailWidth} answers. */
export interface RailWidth {
  /** The width asked for, which a narrow layout may not draw whole. Unset, the stylesheet's. */
  value: number | undefined;
  /** The requested width before a drag began. */
  startedFrom?: number | undefined;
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
    startedFrom: settled ?? kept,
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
  const [styled, setStyled] = useState(RAIL_WIDTH);
  const probe = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = probe.current;
    if (el === null) return undefined;
    const asked = el.firstElementChild!;
    // A used width, which is no number where nothing is laid out.
    const px = (of: Element, otherwise: number): number => {
      const width = parseFloat(getComputedStyle(of).width);
      return Number.isNaN(width) ? otherwise : Math.floor(width);
    };
    const read = (): void => {
      setCap(px(el, Infinity));
      setStyled(px(asked, RAIL_WIDTH));
    };
    read();
    return watchResize([el, asked], read);
  }, []);
  const value = Math.min(cap, width.value ?? styled);
  const [start, setStart] = useState<number | null>(null);
  const base = Math.min(cap, start ?? width.startedFrom ?? styled);
  const max = Math.min(cap, Math.max(RAIL_MAX, base));
  const min = Math.min(RAIL_MIN, base);
  return (
    <>
      <div ref={probe} className={s.railCap} aria-hidden="true"><div className={s.railAsked} /></div>
      <ResizeHandle
        value={value}
        min={min}
        max={max}
        onInput={(next) => {
          if (start === null) setStart(value);
          width.onInput(next);
        }}
        onChange={(next) => { setStart(null); width.onChange(next); }}
        onCancel={() => { setStart(null); width.onCancel(); }}
        aria-label="Resize sections"
      />
    </>
  );
}
