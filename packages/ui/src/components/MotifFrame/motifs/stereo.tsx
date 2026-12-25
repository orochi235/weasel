import { drawn, emphasisStyle, headed, withMotifClass, twistySides } from '../root';
import type { Motif } from '../types';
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
          {horizontal ? (drawn(actions) && <span className={actionStyles.actions}>{actions}</span>) : actions}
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
        <div {...withMotifClass(root, s.stereo)} data-side={side} data-invert={invert || undefined}>
          {side === 'bottom' ? [box, bar] : [bar, box]}
        </div>
      );
    },
  };
}
