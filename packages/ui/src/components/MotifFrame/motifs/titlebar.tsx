import { drawn, emphasisStyle, headed, withMotifClass, twistySides } from '../root';
import type { Motif } from '../types';
import s from './titlebar.module.css';
import actionStyles from './actions.module.css';

/**
 * A solid title strip across the top, the way a desktop window is titled. The
 * strip is the edge color, or the tint where one is named; a theme repaints it
 * through `--wzl-titlebar-surface` and `--wzl-titlebar-fg`, centers the title
 * on the strip with `--wzl-titlebar-align`, and draws the frame's edge in relief with
 * `--wzl-bevel-raised`.
 */
export function titlebar(): Motif<Record<string, never>> {
  return {
    id: 'titlebar',
    params: {},
    render({ heading, body, root }) {
      const { title, titleId, inline, note, twisty, twistyAt, leading, actions } = heading;
      const fold = twistySides({ twisty, twistyAt });
      return (
        <div {...withMotifClass(root, s.titlebar)}>
          {headed(heading) && (
            <div className={s.strip} style={emphasisStyle(root)}>
              <span className={s.side}>
                {fold.start}
                {leading}
              </span>
              <span className={s.mid}>
                {drawn(title) && (
                  <span id={titleId} className={s.label}>
                    {title}
                  </span>
                )}
                {drawn(inline) && <span className={s.inline}>{inline}</span>}
              </span>
              <span className={`${s.side} ${s.end}`}>
                {drawn(actions) && <span className={actionStyles.actions}>{actions}</span>}
                {fold.end}
              </span>
            </div>
          )}
          <div className={s.body}>
            {note}
            {body}
          </div>
        </div>
      );
    },
  };
}
