import type { CSSProperties } from 'react';
import { drawn, emphasisStyle, headed, withMotifClass, twistySides } from '../root';
import type { Motif } from '../types';
import s from './plaque.module.css';
import actionStyles from './actions.module.css';

/** Params for {@link plaque}. */
export interface PlaqueParams {
  /** How much of the tint fills the frame, in percent from 0 to 100. Defaults to 100. */
  mix?: number;
}

/**
 * The tint fills the whole frame. The title, the text and the controls on it
 * are redrawn in black or white, whichever the fill's lightness calls for.
 */
export function plaque(params: PlaqueParams = {}): Motif<PlaqueParams> {
  const { mix } = params;
  if (mix !== undefined && !(mix >= 0 && mix <= 100)) throw new RangeError(`plaque: mix must be from 0 to 100, got ${mix}`);
  return {
    id: 'plaque',
    params,
    render({ heading, body, root }) {
      const { title, titleId, inline, note, twisty, twistyAt, leading, actions } = heading;
      const fold = twistySides({ twisty, twistyAt });
      const rooted = withMotifClass(root, s.plaque);
      const style =
        mix === undefined
          ? rooted.style
          : ({
              ...rooted.style,
              '--wzl-plaque-mix': `${mix}%`,
            } as CSSProperties);
      return (
        <div {...rooted} style={style}>
          <div className={s.content} style={emphasisStyle(root)}>
            {headed(heading) && (
              <div className={s.head}>
                {fold.start}
                {leading}
                {drawn(title) && (
                  <span id={titleId} className={s.label}>
                    {title}
                  </span>
                )}
                {inline}
                {drawn(actions) && <span className={actionStyles.actions}>{actions}</span>}
                {fold.end}
              </div>
            )}
            {note}
            {body}
          </div>
        </div>
      );
    },
  };
}
