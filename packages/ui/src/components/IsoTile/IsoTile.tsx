import { type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactElement, type ReactNode, useEffect, useRef } from 'react';
import { isInControlWithin, pressedElementOf } from '@weasel-js/gestures';
import { sideFaceOf, topFaceOf } from './isoGeometry';
import { usableText } from './usableText';
import s from './IsoTile.module.css';

/** One tile in a tile chart: plain data a consumer maps its own states onto. */
export interface TileItem {
  /** Identifies the item across charts: tracing one key lights every tile carrying it. */
  key: string;
  /** Class names giving the tile its color by setting `--tile`. Default: a neutral gray. */
  tone?: string;
  /** The tile's hover text, and its name as a button. Without one, or with one that is blank, a pickable tile is named
   *  by its `key`. */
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
  /** A pointer coming over the tile, given its `pointerId`: each pointer enters, and leaves, on its own. */
  onPointerEnter?: (pointerId: number) => void;
  /** A pointer leaving, given its `pointerId`, or the tile unmounting while hovered, once for each pointer still over
   *  it. */
  onPointerLeave?: (pointerId: number) => void;
  /** Keyboard focus arriving on the tile itself, on a tile that has `onClick`; not focus on a control among its
   *  children. */
  onFocus?: () => void;
  /** Keyboard focus leaving the tile itself (to a child control too), or the tile unmounting or losing its `onClick`
   *  while focused. */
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
  /** The button's accessible name, on a tile that has `onClick`. Default, and in place of a blank one: its `title`. */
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
  x, y, width, height, depth, tone, title, name, traced = false, onPointerEnter, onPointerLeave, onFocus, onBlur, onClick, children,
}: IsoTileProps): ReactElement {
  const box = { x, y, width, height, depth };
  const hover = usableText(title);
  const { root, enter, leave, gain, lose } = useHeld(onClick !== undefined, { onPointerEnter, onPointerLeave, onFocus, onBlur });
  const className = [s.tile, tone, onClick ? s.pickable : ''].filter(Boolean).join(' ');
  const click = onClick && ((e: MouseEvent) => {
    // The element pressed, not `target`, which names the shadow host of a control inside a shadow root.
    if (!isInControlWithin(pressedElementOf(e.nativeEvent), e.currentTarget)) onClick();
  });
  const press = onClick && ((e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) onClick();
  });
  const button = onClick ? { role: 'button', tabIndex: 0, 'aria-label': usableText(name) ?? hover, onKeyDown: press, onFocus: gain, onBlur: lose } : {};
  return (
    <g ref={root} className={className} data-traced={traced ? '' : undefined} onPointerEnter={enter} onPointerLeave={leave}
      onClick={click} {...button}>
      {hover !== undefined && <title>{hover}</title>}
      <rect className={s.face} x={x} y={y} width={width} height={height} />
      <polygon className={`${s.face} ${s.top}`} points={topFaceOf(box)} />
      <polygon className={`${s.face} ${s.side}`} points={sideFaceOf(box)} />
      {children}
    </g>
  );
}

type TileHandlers = Pick<IsoTileProps, 'onPointerEnter' | 'onPointerLeave' | 'onFocus' | 'onBlur'>;

/** Wraps a tile's hover and focus handlers so that every enter or focus is followed by its leave or blur, which React
 *  never fires for a tile removed while hovered or focused, nor the browser for one that stops being a button. */
function useHeld(pickable: boolean, { onPointerEnter, onPointerLeave, onFocus, onBlur }: TileHandlers) {
  const root = useRef<SVGGElement>(null);
  const held = useRef({ hovered: new Set<number>(), focused: false, onPointerLeave, onFocus, onBlur });
  useEffect(() => { Object.assign(held.current, { onPointerLeave, onFocus, onBlur }); });
  useEffect(() => {
    const h = held.current;
    return () => {
      const still = [...h.hovered];
      h.hovered.clear();
      for (const id of still) h.onPointerLeave?.(id);
    };
  }, []);
  useEffect(() => {
    if (!pickable) return;
    const h = held.current;
    // A button again before the browser moved focus off it.
    if (!h.focused && root.current?.matches(':focus')) {
      h.focused = true;
      h.onFocus?.();
    }
    return () => {
      if (h.focused) h.onBlur?.();
      h.focused = false;
    };
  }, [pickable]);
  const focus = (on: boolean, then?: () => void) => (e: FocusEvent) => {
    // Focus events bubble from a child control: only the tile's own focus is the tile's.
    if (e.target !== e.currentTarget) return;
    held.current.focused = on;
    then?.();
  };
  return {
    root,
    enter: (e: PointerEvent) => {
      held.current.hovered.add(e.pointerId);
      onPointerEnter?.(e.pointerId);
    },
    leave: (e: PointerEvent) => {
      held.current.hovered.delete(e.pointerId);
      onPointerLeave?.(e.pointerId);
    },
    gain: focus(true, onFocus),
    lose: focus(false, onBlur),
  };
}
