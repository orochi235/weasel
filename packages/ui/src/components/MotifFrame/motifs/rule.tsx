import type { ReactNode } from 'react';
import { drawn, headed, headingTag, withMotifClass, twistySides } from '../root';
import type { Motif } from '../types';
import s from './rule.module.css';

const ruleTwisty = (twisty: ReactNode) =>
  drawn(twisty) && (
    <span className={s.twisty}>
      {twisty}
    </span>
  );

/** The title centered between two rules, on a sunken fill: `PropertyGroup`'s look. */
export function rule(): Motif<Record<string, never>> {
  return {
    id: 'rule',
    params: {},
    render({ heading, body, root }) {
      const { title, titleId, inline, note, level, twisty, twistyAt, leading, actions } = heading;
      const fold = twistySides({ twisty, twistyAt });
      // The heading is named by the title alone, not the twisty's label or the inline control too.
      const Heading = drawn(title) ? headingTag(level, 3) : 'div';
      const named = drawn(title) && (drawn(fold.start) || drawn(inline));
      const titled = headed(heading) && (
        <Heading className={s.title} aria-labelledby={named ? titleId : undefined}>
          <span className={s.line} aria-hidden="true" />
          <span className={s.mid}>
            {ruleTwisty(fold.start)}
            {drawn(title) && <span id={titleId} className={s.text}>{title}</span>}
            {inline}
          </span>
          <span className={s.line} aria-hidden="true" />
        </Heading>
      );
      return (
        <div {...withMotifClass(root, s.rule)}>
          {/* One row whether or not leading or actions show, so a control in the title keeps its element as they come and go. */}
          {titled && (
            <div className={s.headRow}>
              {drawn(leading) && <span className={s.leading}>{leading}</span>}
              {titled}
              {drawn(actions) && <span className={s.actions}>{actions}</span>}
              {/* An end twisty ends the heading, after the actions, as in every other motif with a row. */}
              {ruleTwisty(fold.end)}
            </div>
          )}
          {note}
          {body}
        </div>
      );
    },
  };
}
