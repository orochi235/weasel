import './issues.css';
import { useHoldMarks } from '@weasel-js/labkit';
import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import { TextArea } from '@weasel-js/ui/components/TextArea';
import { type FormEvent, useState } from 'react';
import type { ForgeIssue } from '../../vite/issues/answer';
import type { IssueReport } from './tracker';

export type { ForgeIssue } from '../../vite/issues/answer';
export type { IssueReport } from './tracker';

export interface IssuesPanelProps {
  component: string;
  storyId: string;
  /** The component's open issues. Absent, the panel is not connected to a tracker and says so. */
  issues?: readonly ForgeIssue[];
  /** Shown in place of the list when `issues` is absent: why the tracker lists nothing, or that it is still asking. */
  listNote?: string;
  /** Where the rest of the open issues are, when `issues` holds only some of them. */
  moreHref?: string;
  /** Whether the trial reported on takes marks, so a report can point at its mark tools. */
  marks?: boolean;
  /**
   * Absent, the Report button stays disabled. Returns the address it could not open when the browser blocked it, and
   * the form stays open with its draft and a link to that address.
   */
  onReport?: (report: IssueReport) => string | undefined;
  /** Why Report is disabled, said in the open report while `onReport` is absent: it is not connected, by default. */
  reportNote?: string;
  /** Called as a report opens, so the host can refresh what the report will name. */
  onOpenReport?: () => void;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** When an issue was opened, or nothing where its date cannot be read. */
function Opened({ at }: { at: string }) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time className={`fg-issues__opened ${num.numeric}`} dateTime={at}>
      {dateFormat.format(date)}
    </time>
  );
}

interface IssueListProps {
  component: string;
  issues?: readonly ForgeIssue[];
  note?: string;
  moreHref?: string;
}

function IssueList({ component, issues, note, moreHref }: IssueListProps) {
  if (!issues) return <p className="fg-issues__note">{note ?? 'Not connected to an issue tracker.'}</p>;
  if (issues.length === 0) return <p className="fg-issues__note">No open issues for {component}.</p>;
  return (
    <>
      <ul className="fg-issues__list">
        {issues.map((issue) => (
          <li key={issue.number} className="fg-issues__item">
            <a href={issue.url} target="_blank" rel="noreferrer" className="fg-issues__link">
              <span className={`fg-issues__number ${num.numeric}`}>#{issue.number}</span>
              <span className="fg-issues__title">{issue.title}</span>
            </a>
            <Opened at={issue.opened} />
          </li>
        ))}
      </ul>
      {moreHref ? (
        <p className="fg-issues__note">
          <a href={moreHref} target="_blank" rel="noreferrer">
            More open issues on GitHub
          </a>
        </p>
      ) : null}
    </>
  );
}

interface ReportFormProps extends Pick<IssuesPanelProps, 'component' | 'storyId' | 'onReport' | 'reportNote' | 'marks'> {
  onClose: () => void;
}

/**
 * The open report. Where the trial takes marks, the lab shows them while it is open, so the trial can be marked up for
 * the screenshot.
 */
function ReportForm({ component, storyId, onReport, reportNote, marks = false, onClose }: ReportFormProps) {
  useHoldMarks(marks);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  // The address a blocked tab would have opened, with the draft it was made from: an edit since withdraws it.
  const [blocked, setBlocked] = useState<{ href: string; title: string; body: string } | null>(null);
  const fallback = blocked && blocked.title === title && blocked.body === body ? blocked.href : null;
  const canReport = onReport !== undefined && title.trim() !== '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canReport) return;
    const unopened = onReport({ component, storyId, title: title.trim(), body });
    if (unopened === undefined) onClose();
    else setBlocked({ href: unopened, title, body });
  };
  return (
    <form className="fg-issues__group" aria-label="Report an issue" onSubmit={submit}>
      <h3 className="fg-issues__heading">Report</h3>
      <p className="fg-issues__note">
        {marks
          ? 'Draw on the trial with the rail’s mark tools, then take the screenshot to paste.'
          : 'Take a screenshot of the trial to paste.'}
      </p>
      <Input label="Title" value={title} onChange={setTitle} />
      <TextArea label="Description" value={body} onChange={setBody} placeholder="What did you expect, and what happened?" />
      <div className="fg-issues__actions">
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" type="submit" disabled={!canReport}>
          Report
        </Button>
      </div>
      {onReport ? null : <p className="fg-issues__note">{reportNote ?? 'Reporting is not connected yet.'}</p>}
      {fallback === null ? null : (
        <p className="fg-issues__note" role="status">
          The browser blocked the new tab.{' '}
          <a href={fallback} target="_blank" rel="noreferrer">
            Open the report on GitHub
          </a>
        </p>
      )}
    </form>
  );
}

/** A component's open issues, and a report to open against it. */
export function IssuesPanel({
  component,
  storyId,
  issues,
  listNote,
  moreHref,
  marks,
  onReport,
  reportNote,
  onOpenReport,
}: IssuesPanelProps) {
  const [reporting, setReporting] = useState(false);
  return (
    <div className="fg-issues">
      <section className="fg-issues__group" aria-label="Open issues">
        <h3 className="fg-issues__heading">Open</h3>
        <IssueList
          component={component}
          {...(issues ? { issues } : {})}
          {...(listNote ? { note: listNote } : {})}
          {...(moreHref ? { moreHref } : {})}
        />
      </section>
      {reporting ? (
        <ReportForm
          component={component}
          storyId={storyId}
          {...(marks === undefined ? {} : { marks })}
          {...(onReport ? { onReport } : {})}
          {...(reportNote ? { reportNote } : {})}
          onClose={() => setReporting(false)}
        />
      ) : (
        <div className="fg-issues__actions">
          <Button
          size="sm"
          onClick={() => {
            setReporting(true);
            onOpenReport?.();
          }}
        >
            Report an issue…
          </Button>
        </div>
      )}
    </div>
  );
}
