import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { useLabCommands } from '../lab/LabContext';

/**
 * Stands in for a trial with no runtime to mount: one whose record or instrument is gone, such as a saved layout
 * naming a story since renamed, or one waiting on its instrument's marks. It carries what `TrialChrome`'s frame
 * would, so a press in it focuses the trial and its Close still works.
 */
export function TrialStandIn({
  id,
  title,
  isLast,
  closeBlocked,
  loading = false,
  children,
}: {
  id: string;
  /** What the trial is called, for its accessible name. */
  title: string;
  isLast: boolean;
  /** Why Close is disabled, where it is: the lab's only trial, or one the lab holds no record of. */
  closeBlocked?: string;
  /** Waiting on the instrument's marks, rather than missing something it needs. */
  loading?: boolean;
  children: string;
}) {
  const lab = useLabCommands();
  return (
    <section
      className={`lk-trial lk-trial--stand-in${loading ? ' lk-trial--loading' : ''}`}
      data-trial-id={id}
      data-focused={!isLast && lab.focusedTrialId === id ? 'true' : undefined}
      aria-label={`Trial ${title}`}
      aria-busy={loading || undefined}
      tabIndex={-1}
    >
      <span className="lk-trial__stand-in-message" role={loading ? 'status' : undefined}>
        {children}
      </span>
      <Button
        {...CLOSE_BUTTON_PROPS}
        aria-label="Close trial"
        className="lk-trial__stand-in-close"
        disabled={closeBlocked !== undefined}
        disabledReason={closeBlocked}
        onClick={() => lab.closeTrial(id)}
      />
    </section>
  );
}
