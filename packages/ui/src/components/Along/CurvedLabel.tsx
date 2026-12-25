import { useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { lineCenterAlong, placeLineAlong, runLength } from '@weasel-js/geom';
import { graphemeEnds, joiningRuns, textEngineGeneration, visualGraphemes } from '@weasel-js/text';
import { useRun } from '../Run';
import { layoutWidth } from './layoutWidth';
import { placeStyle } from './placeOnRun';
import { useInlineDirection } from './useRowRun';
import on from './onRun.module.css';
import s from './CurvedLabel.module.css';
import { watchResize } from '@weasel-js/react';

/** Props of `CurvedLabel`. */
export interface CurvedLabelProps {
  text: string;
  /** Px the text is laid back along the track from where the `Along`'s `align` puts it. Default 0. */
  offset?: number;
  /** Px the text stands off the track, toward its own top. Default 0. */
  shift?: number;
  className?: string;
}

const graphemes = (text: string): string[] => {
  let at = 0;
  return graphemeEnds(text).map((end) => text.slice(at, (at = end)));
};

/**
 * A line of text laid along the shape of the `Along` it sits in, one span per grapheme, each centered on its place and
 * tipped to the track; letters of a joining script that join share one span, so Arabic is shaped joined.
 * The text reads upright where it sits whichever way the shape runs, judged at the text's own middle, so a label long
 * enough to cross 3 or 9 o'clock still tips over toward one end, as text on a path does. On a closed shape it carries
 * on past the seam, and a grapheme a whole lap on is not shown. Its spans are in the order the bidi algorithm shows them under its
 * computed `direction`, which also says which end the `Along`'s `align` starts from. Reordering takes the engine given to
 * `registerBidi` (`@weasel-js/text`); with none, the text shows in logical order left to right. The center of each glyph box sits
 * on the track, so `shift` lifts the text clear of a line drawn along it. It takes its font and color from its
 * parent, takes no pointer input, and is named by `text` as one image. Outside an `Along` it is a plain line of text.
 */
export function CurvedLabel({ text, offset = 0, shift = 0, className }: CurvedLabelProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const direction = useInlineDirection(root);
  // Keyed on the engine generation too: registering, replacing or removing a bidi engine reorders the same text.
  const engines = textEngineGeneration();
  const chars = useMemo(
    () => visualGraphemes(joiningRuns(graphemes(text)), direction),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `engines` is read through visualGraphemes' registry
    [text, direction, engines],
  );
  const [lengths, setLengths] = useState<readonly number[]>([]);
  const { shape, align } = useRun();
  const laid = shape !== undefined;

  useLayoutEffect(() => {
    const spans = [...(root.current?.children ?? [])] as HTMLElement[];
    const measure = (): void => {
      const widths = spans.map(layoutWidth);
      setLengths((prev) => (prev.length === widths.length && prev.every((w, i) => w === widths[i]) ? prev : widths));
    };
    measure();
    // A web font landing after mount, or any other change to a span's size, changes its width; watched by the border
    // box it is measured across, so padding or a border alone measures again.
    return watchResize(spans, measure, { box: 'border-box' });
  }, [chars, laid]);

  const cls = className ? `${s.label} ${className}` : s.label;
  if (shape === undefined) {
    return <div ref={root} className={cls} role="img" aria-label={text}>{text}</div>;
  }
  const widths = chars.map((_, i) => lengths[i] ?? 0);
  const center = lineCenterAlong(shape, runLength(widths, 0), align ?? 'center', offset, direction);
  const { places, drawn } = placeLineAlong(shape, widths, center, { direction, shift });
  return (
    <div ref={root} className={cls} role="img" aria-label={text} data-laid="">
      {chars.map((ch, i) => (
        // A grapheme a whole lap round a closed shape is hidden, not dropped, and keeps its box: its width is measured
        // from its span.
        <span
          key={i} className={`${on.onRun} ${s.char}`} aria-hidden="true"
          style={drawn[i] ? placeStyle(places[i]!) : { ...placeStyle(places[i]!), visibility: 'hidden' }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}
