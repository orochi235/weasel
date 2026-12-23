import { type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode, useEffect, useRef } from 'react';
import { isInControlWithin } from '@weasel-js/gestures';
import { sideFaceOf, topFaceOf } from './isoGeometry';
import s from './IsoTile.module.css';

/** One tile in a tile chart: plain data a consumer maps its own states onto. */
export interface TileItem {
  /** Identifies the item across charts: tracing one key lights every tile carrying it. */
  key: string;
  /** Class names giving the tile its color by setting `--tile`. Default: a neutral gray. */
  tone?: string;
  /** The tile's hover text, and its name as a button. Without one, a pickable tile is named by its `key`. */
  title?: string;
}

/** Props for `<IsoTile>`. A tile with `onClick` is a button, so it takes a `name` or a `title` to be named by. */
export type IsoTileProps = {
  /** The front face's left edge, in the SVG's units. */
  x: number;
  /** The front face's top edge. */
  y: number;
  width: number;
  height: number;
  /** How far the top and side faces recede, up and to the right. */
  depth: number;
  /** Class names giving the tile its color by setting `--tile`. */
  tone?: string;
  /** Marks the tile `data-traced`, so a tone can restyle the traced tile (`.mine[data-traced]`). */
  traced?: boolean;
  onPointerEnter?: () => void;
  /** The pointer leaving, or the tile unmounting while hovered. */
  onPointerLeave?: () => void;
  /** Keyboard focus arriving, on a tile that has `onClick`. */
  onFocus?: () => void;
  /** Keyboard focus leaving, or the tile unmounting while focused, on a tile that has `onClick`. */
  onBlur?: () => void;
  /** Drawn after the faces, in the same coordinates: a marker on the tile. A link or other control among them keeps its
   *  own clicks and keys. */
  children?: ReactNode;
} & ({
  onClick?: undefined;
  title?: string;
  name?: string;
} | {
  /** Given, the tile shows a pointer cursor, hears clicks, and is a button named by its `name`: it takes focus and
   *  answers Enter and Space. */
  onClick?: () => void;
  /** Hover text. */
  title?: string;
  /** The button's accessible name, on a tile that has `onClick`. Default: its `title`. */
  name: string;
} | {
  onClick?: () => void;
  title: string;
  name?: string;
});

/**
 * A tile drawn in SVG as a front face with a lit top and a shaded side receding up and to the right, every face in
 * the color its `tone` gives `--tile`. Goes inside an `<svg>`.
 *
 * Inside a tile chart, a faded tile shows `--tile-shown` in place of `--tile`; `--tile-lit` (default 1.3) and
 * `--tile-edge` (default 0.5) set the top face's brightness and the faces' edge width.
 */
export function IsoTile({
  x, y, width, height, depth, tone, title, name = title, traced = false, onPointerEnter, onPointerLeave, onFocus, onBlur, onClick, children,
}: IsoTileProps): ReactElement {
  const box = { x, y, width, height, depth };
  const { enter, leave, gain, lose } = useHeldUntilUnmount(onPointerEnter, onPointerLeave, onFocus, onBlur);
  const className = [s.tile, tone, onClick ? s.pickable : ''].filter(Boolean).join(' ');
  const click = onClick && ((e: MouseEvent) => {
    if (!isInControlWithin(e.target, e.currentTarget)) onClick();
  });
  const press = onClick && ((e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) onClick();
  });
  const button = onClick ? { role: 'button', tabIndex: 0, 'aria-label': name, onKeyDown: press, onFocus: gain, onBlur: lose } : {};
  return (
    <g className={className} data-traced={traced ? '' : undefined} onPointerEnter={enter} onPointerLeave={leave}
      onClick={click} {...button}>
      {title !== undefined && <title>{title}</title>}
      <rect className={s.face} x={x} y={y} width={width} height={height} />
      <polygon className={`${s.face} ${s.top}`} points={topFaceOf(box)} />
      <polygon className={`${s.face} ${s.side}`} points={sideFaceOf(box)} />
      {children}
    </g>
  );
}

/** Wraps a tile's hover and focus handlers so that unmounting while hovered or focused still hears the leave or blur,
 *  which React never fires for a removed element. */
function useHeldUntilUnmount(onEnter?: () => void, onLeave?: () => void, onFocus?: () => void, onBlur?: () => void) {
  const held = useRef({ hovered: false, focused: false, onLeave, onBlur });
  useEffect(() => {
    held.current.onLeave = onLeave;
    held.current.onBlur = onBlur;
  });
  useEffect(() => {
    const h = held.current;
    return () => {
      if (h.hovered) h.onLeave?.();
      if (h.focused) h.onBlur?.();
    };
  }, []);
  const mark = (key: 'hovered' | 'focused', on: boolean, then?: () => void) => () => {
    held.current[key] = on;
    then?.();
  };
  return {
    enter: mark('hovered', true, onEnter),
    leave: mark('hovered', false, onLeave),
    gain: mark('focused', true, onFocus),
    lose: mark('focused', false, onBlur),
  };
}
