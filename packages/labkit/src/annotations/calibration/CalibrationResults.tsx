import { copyText } from '@weasel-js/react';
import { Button } from '@weasel-js/ui/components/Button';
import { type RefObject, useRef, useState } from 'react';
import { useAnnotations } from '../controls/AnnotationsContext';
import type { Annotation, AnnotationsApi } from '../types';
import { type CalibrationConfig, pxPerUnit } from './condition';
import { CONTENT, EXERCISES } from './exercises';
import { type ExerciseScore, formatPx, scoreAll } from './score';

export const PICTURE_TARGET = 'picture';

/** The marks made under this condition: a stale one was made under another and describes a different picture. */
export function freshMarks(api: AnnotationsApi, config: CalibrationConfig): Annotation[] {
  return api.query({ target: PICTURE_TARGET }).filter((m) => !api.isStale(m, config));
}

/** The elements the run was drawn in: the picture, and the pane that shows it, scrolled under the scrolled condition. */
export interface CalibrationElements {
  picture: HTMLElement | null;
  frame: HTMLElement | null;
}

const rectOf = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
};

/** Everything a review needs to replay the run: the marks, how they scored, and what they were drawn on, with how far
 *  the pane was scrolled and how much of the picture it showed. */
export function calibrationReport(
  api: AnnotationsApi,
  config: CalibrationConfig,
  scores: readonly ExerciseScore[],
  { picture, frame }: CalibrationElements,
) {
  return {
    condition: config,
    pxPerUnit: pxPerUnit(config),
    devicePixelRatio: window.devicePixelRatio,
    userAgent: navigator.userAgent,
    target: {
      id: PICTURE_TARGET,
      content: CONTENT,
      clientRect: picture ? rectOf(picture) : null,
    },
    scrollport: frame
      ? {
          clientRect: rectOf(frame),
          scrollLeft: frame.scrollLeft,
          scrollTop: frame.scrollTop,
          clientWidth: frame.clientWidth,
          clientHeight: frame.clientHeight,
        }
      : null,
    scores,
    annotations: api.toJSON(),
  };
}

const px = (v: number | undefined): string => (v === undefined ? '—' : formatPx(v));

function Row({ instruction, score }: { instruction: string; score: ExerciseScore }) {
  return (
    <tr className="lk-cal__row" data-exercise={score.id} data-status={score.status}>
      <th scope="row" className="lk-cal__instruction" title={score.reason}>
        {instruction}
      </th>
      <td className={`lk-cal__status lk-cal__status--${score.status}`}>{score.status}</td>
      <td className="lk-cal__num">{px(score.errorPx)}</td>
      <td className="lk-cal__num">{px(score.maxPx)}</td>
    </tr>
  );
}

/** How the last copy went, and which run it copied: the marks' version and the condition. */
type Copied = { status: 'copied' | 'failed'; run: string } | null;

/** One row per exercise — its status and error in screen px — and a button copying the whole run as JSON. */
export function CalibrationResults({
  config,
  picture,
  frame,
}: {
  config: CalibrationConfig;
  picture: RefObject<HTMLElement | null>;
  frame: RefObject<HTMLElement | null>;
}) {
  const api = useAnnotations();
  const scores = scoreAll(EXERCISES, freshMarks(api, config), CONTENT, pxPerUnit(config));
  const [copied, setCopied] = useState<Copied>(null);
  /** Counts copies begun: only the newest one's outcome is shown, whatever order the clipboard settles them in. */
  const copies = useRef(0);
  const passed = scores.filter((s) => s.status === 'pass').length;
  const run = `${api.version()} ${JSON.stringify(config)}`;
  // A copy of an earlier run says nothing about this one, even one that finishes after the run changed.
  const status = copied?.run === run ? copied.status : null;

  const copy = () => {
    const report = calibrationReport(api, config, scores, {
      picture: picture.current,
      frame: frame.current,
    });
    const n = ++copies.current;
    void copyText(JSON.stringify(report, null, 2)).then((took) => {
      if (n === copies.current) setCopied({ status: took ? 'copied' : 'failed', run });
    });
  };

  return (
    <section className="lk-cal__results" aria-label="Calibration results">
      <table className="lk-cal__table">
        <thead>
          <tr>
            <th scope="col">Exercise</th>
            <th scope="col">Status</th>
            <th scope="col" className="lk-cal__num">
              Error px
            </th>
            <th scope="col" className="lk-cal__num">
              Max px
            </th>
          </tr>
        </thead>
        <tbody>
          {EXERCISES.map((ex, i) => (
            <Row key={ex.id} instruction={ex.instruction} score={scores[i] as ExerciseScore} />
          ))}
        </tbody>
      </table>
      <div className="lk-cal__actions">
        <Button onClick={copy}>Copy report</Button>
        <span className="lk-cal__summary">
          {passed} of {EXERCISES.length} pass
          {status === 'copied' ? ' · copied' : status === 'failed' ? ' · copy failed' : ''}
        </span>
      </div>
    </section>
  );
}
