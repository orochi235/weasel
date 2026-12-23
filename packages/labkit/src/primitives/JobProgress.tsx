import { Icon } from '@weasel-js/ui/components/Icon';
import { icon } from '../icons.gen';
import type { JobHandle } from '../job/types';

/** Props for `<JobProgress>`. */
export interface JobProgressProps {
  job: JobHandle;
  className?: string;
}

/** The digits a count with no total reserves, so it climbs to 99999 without moving what follows it. */
const OPEN_COUNT_DIGITS = 5;

/** A running job's progress, failures and outcome. Determinate once the job
 *  reports a total; a job that cannot count up front never sends one, so the
 *  bar sweeps while it runs rather than inventing a denominator, and ends full
 *  when it finishes or empty when it fails. */
export function JobProgress({ job, className }: JobProgressProps) {
  const { status, done, total, failures, error } = job;
  if (status === 'idle') return null;

  // A failed item is one the job has got through: `total` counts it, `done` does not.
  const handled = done + failures.length;
  // A total of zero is as known as any other: the job had nothing to get through.
  const determinate = total !== null;
  // A total revised below what the job has got through widens the range to the
  // count, so the fill, the progressbar's value and the count's sizer agree.
  const range = determinate ? Math.max(total, handled) : 0;
  // Only a running job sweeps: one that ended without a total says how it ended.
  const sweeping = !determinate && status === 'running';
  const fraction = range > 0 ? handled / range : determinate || status === 'done' ? 1 : 0;
  const outcome = status === 'running' ? null : status === 'done' ? 'Done' : 'Failed';
  const counted = determinate ? `${handled} of ${range}` : null;
  // One that ended without a total reports its full or empty bar as a fraction of 1.
  const value = determinate
    ? { now: handled, max: range }
    : sweeping
      ? null
      : { now: fraction, max: 1 };
  // A running job reads as its percentage, which an empty range has none of.
  const valueText =
    outcome || range === 0 ? [outcome, counted].filter(Boolean).join(', ') || undefined : undefined;
  const cls = ['lk-job', `lk-job--${status}`, className].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <div
        className={`lk-job__track${sweeping ? ' lk-job__track--indeterminate' : ''}`}
        role="progressbar"
        aria-label="Job progress"
        aria-valuenow={value?.now}
        aria-valuemin={value ? 0 : undefined}
        aria-valuemax={value?.max}
        aria-valuetext={valueText}
      >
        {/* Scaling a full-width bar keeps the fill off the layout path, so
            progress updates never reflow the status bar. */}
        <div
          className="lk-job__fill"
          style={sweeping ? undefined : { transform: `scaleX(${fraction})` }}
        />
      </div>

      <span className="lk-job__count">
        <span>
          {handled}
          {determinate ? ` / ${range}` : ''}
        </span>
        {/* The widest count this job reaches, unseen, holds the cell's width as the count climbs;
            with no total to bound it, a reserve of digits does. */}
        <span className="lk-job__count-sizer" aria-hidden="true">
          {determinate
            ? `${range} / ${range}`
            : '0'.repeat(Math.max(String(handled).length, OPEN_COUNT_DIGITS))}
        </span>
      </span>

      {failures.length > 0 && (
        <span className="lk-job__failures" title={failures.map((f) => f.error).join('\n')}>
          <Icon name={icon('ui:warning')} size={14} />
          {failures.length} failed
        </span>
      )}

      {error && (
        <span className="lk-job__error" title={error}>
          <Icon name={icon('ui:error')} size={14} />
          {error}
        </span>
      )}

      {status === 'running' && (
        <button type="button" className="lk-job__cancel" onClick={job.cancel}>
          Cancel
        </button>
      )}
    </div>
  );
}
