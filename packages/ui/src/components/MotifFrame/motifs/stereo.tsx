import { Component, type ReactNode, type RefObject, useRef, useState } from 'react';
import { drawn, emphasisStyle, headed, withMotifClass, twistySides } from '../root';
import type { Motif, RootProps } from '../types';
import { useFlowSignal } from '../../../useFlowSignal';
import s from './stereo.module.css';
import actionStyles from './actions.module.css';

/** Params for {@link stereo}. */
export interface StereoParams {
  /** The edge the label bar runs along. Defaults to `'left'`. */
  side?: 'top' | 'right' | 'bottom' | 'left';
  /**
   * Where the title sits along the bar, in its reading direction: `start` is
   * the bottom of a left bar and the top of a right one under `dir="ltr"`, and
   * the other end of each under `dir="rtl"`. Defaults to `'center'`.
   */
  labelAlign?: 'start' | 'center' | 'end';
  /** Swaps the bar's fill and title colors, and the border takes the title's. Defaults to false. */
  invert?: boolean;
}

/**
 * A label bar along one edge, in the tint, the way the back of an A/V
 * receiver labels a group of jacks. The title is never upside-down and is
 * read from inside the frame: a left bar reads bottom to top, a right bar top
 * to bottom, and top and bottom bars read across.
 */
export function stereo(params: StereoParams = {}): Motif<StereoParams> {
  const { side = 'left', labelAlign = 'center', invert = false } = params;
  return {
    id: 'stereo',
    params,
    render({ heading, body, root }) {
      const { title, titleId, inline, note, twisty, twistyAt, leading, actions } = heading;
      const horizontal = side === 'top' || side === 'bottom';
      const fold = twistySides({ twisty, twistyAt });
      const bar = headed(heading) && (
        <div key="bar" className={s.bar} style={emphasisStyle(root)} data-align={labelAlign}>
          {fold.start}
          {leading}
          {drawn(title) && (
            <span id={titleId} className={s.label}>
              {title}
            </span>
          )}
          {inline}
          {drawn(actions) && (
            <span className={horizontal ? `${actionStyles.actions} ${s.actions}` : s.sideActions}>{actions}</span>
          )}
          {fold.end}
        </div>
      );
      const box = (
        <div key="body" className={s.body}>
          {note}
          {body}
        </div>
      );
      // A bottom bar follows the body in the DOM as on screen, so the keyboard reaches them in the order they show.
      // Keyed, so moving a mounted frame's bar to another side moves the caller's controls rather than remounting them.
      return (
        <StereoRoot root={root} side={side} invert={invert}>
          {side === 'bottom' ? [box, bar] : [bar, box]}
        </StereoRoot>
      );
    },
  };
}

/**
 * Which way a vertical writing mode runs the frame's axes, or `undefined` for a horizontal one: `rl` and `lr` name
 * the block direction, and `lr-up` is `sideways-lr`, whose lines also run bottom to top.
 */
type Writing = 'rl' | 'lr' | 'lr-up' | undefined;

function writingOf(mode: string): Writing {
  if (mode === 'sideways-lr') return 'lr-up';
  if (mode.startsWith('vertical-') || mode.startsWith('sideways-')) return mode.endsWith('-rl') ? 'rl' : 'lr';
  return undefined;
}

/**
 * The writing mode `el` lays out in, read after each commit: a stylesheet cannot select on an inherited writing
 * mode, and `side` names a physical edge that the flex axes, being logical, would otherwise turn with the text.
 * Horizontal until the first layout.
 */
function useWriting(el: RefObject<HTMLElement | null>): Writing {
  const [writing, setWriting] = useState<Writing>(undefined);
  useFlowSignal(el, (node) => {
    const next = writingOf(getComputedStyle(node).writingMode);
    if (next !== writing) setWriting(next);
  }, '::after');
  return writing;
}

/** The frame's root, carrying the writing mode it lays out in so its stylesheet can keep each bar on its edge. */
function StereoRoot({ root, side, invert, children }: { root: RootProps; side: string; invert: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const writing = useWriting(ref);
  return (
    <StereoSeat frame={ref} attrs={withMotifClass(root, s.stereo)} side={side} invert={invert} writing={writing}>
      {children}
    </StereoSeat>
  );
}

interface StereoSeatProps {
  frame: RefObject<HTMLDivElement | null>;
  attrs: RootProps;
  side: string;
  invert: boolean;
  writing: Writing;
  children: ReactNode;
}

class StereoSeat extends Component<StereoSeatProps> {
  getSnapshotBeforeUpdate(previous: StereoSeatProps): HTMLElement | null {
    if ((previous.side === 'bottom') === (this.props.side === 'bottom')) return null;
    const frame = this.props.frame.current;
    const focused = (frame?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    return focused && 'focus' in focused && frame?.contains(focused) ? focused as HTMLElement : null;
  }

  componentDidUpdate(_previous: StereoSeatProps, _state: unknown, focused: HTMLElement | null) {
    const frame = this.props.frame.current;
    if (!focused?.isConnected || !frame?.contains(focused)) return;
    const scope = frame.getRootNode() as Document | ShadowRoot;
    const doc = frame.ownerDocument;
    const documentFocus = doc.activeElement;
    if (scope.activeElement && scope.activeElement !== doc.body) return;
    if (!documentFocus || documentFocus === doc.body) focused.focus({ preventScroll: true });
  }

  render() {
    const { frame, attrs, side, invert, writing, children } = this.props;
    return (
      <div ref={frame} {...attrs} data-side={side} data-invert={invert || undefined} data-writing={writing}>
        {children}
      </div>
    );
  }
}
