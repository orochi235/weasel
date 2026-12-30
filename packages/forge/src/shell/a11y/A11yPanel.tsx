import './A11yPanel.css';
import {
  Button,
  type LabContribution,
  TrialIdContext,
  useLabContext,
  useTrialId,
} from '@weasel-js/labkit';
import num from '@weasel-js/theme/numeric.module.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { A11yFinding, A11yNode, A11yOutcome } from '../../protocol/messages';
import { useTrialFrame } from '../trialFrames';
import { plainReason } from './reasons';
import { compositeKey } from '@weasel-js/registry';

/** Which report list a finding sits in: a rule id can be in both, as axe's colour-contrast often is. */
type Group = 'violations' | 'incomplete';

/**
 * What the pointer or focus is on: a finding, or one of its rows. It names the item rather than holding its nodes, so
 * the nodes are always the current report's and an item the report no longer lists names nothing.
 */
interface Item {
  group: Group;
  finding: string;
  /** The row's node target; absent for the whole finding. */
  target?: readonly string[];
}

/** Where the pointer and the keyboard focus are, each on its own, and which of them arrived last. */
interface Pointed {
  hover: Item | null;
  focus: Item | null;
  latest: 'hover' | 'focus';
}

const NOTHING_POINTED: Pointed = { hover: null, focus: null, latest: 'hover' };

/** Sets or clears one source; the other source stands. */
type Point = (source: 'hover' | 'focus', item: Item | null) => void;

const sameTarget = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((s, i) => s === b[i]);

function sameItem(a: Item | null, b: Item | null): boolean {
  if (!a || !b) return a === b;
  return a.group === b.group && a.finding === b.finding &&
    (a.target && b.target ? sameTarget(a.target, b.target) : a.target === b.target);
}

/** The nodes `item` names in `outcome`, or null when that report does not list it. */
function resolveItem(outcome: A11yOutcome | null, item: Item | null): readonly A11yNode[] | null {
  if (!item || !outcome?.ok) return null;
  const finding = outcome.report[item.group].find((f) => f.id === item.finding);
  if (!finding) return null;
  if (!item.target) return finding.nodes;
  const target = item.target;
  const node = finding.nodes.find((n) => sameTarget(n.target, target));
  return node ? [node] : null;
}

/** Handlers pointing at `item` while the pointer or focus is inside the element they are spread on. */
function pointAt(point: Point, item: Item) {
  const enter = (source: 'hover' | 'focus') => (event: { stopPropagation(): void }) => {
    event.stopPropagation();
    point(source, item);
  };
  return {
    onMouseOver: enter('hover'),
    onFocus: enter('focus'),
    onMouseLeave: () => point('hover', null),
    onBlur: () => point('focus', null),
  };
}

function Finding({ group, finding, point }: { group: Group; finding: A11yFinding; point: Point }) {
  return (
    <li className="fg-a11y__finding" {...pointAt(point, { group, finding: finding.id })}>
      <p className="fg-a11y__help">
        <a href={finding.helpUrl} target="_blank" rel="noreferrer">
          {finding.help}
        </a>
        {finding.impact ? <span className="fg-a11y__impact" data-impact={finding.impact}>{finding.impact}</span> : null}
      </p>
      <ul className="fg-a11y__nodes" role="list">
        {finding.nodes.map((node) => {
          const reason = plainReason(node.reason);
          const item: Item = { group, finding: finding.id, target: node.target };
          return (
            <li key={compositeKey([finding.id, ...node.target])} {...pointAt(point, item)}>
              <button
                type="button"
                className="fg-a11y__target"
                aria-label={`Highlight ${node.target.join(' ')}`}
                // Activation goes through focus, so a click that moves no focus (an assistive technology's, or a
                // browser that does not focus a clicked button) still highlights, and blur still ends it.
                onClick={(event) => {
                  event.currentTarget.focus();
                  point('focus', item);
                }}
              >
                <code>{node.target.join(' ')}</code>
              </button>
              {reason ? (
                <p className="fg-a11y__reason">{reason}</p>
              ) : node.failureSummary ? (
                // What a violation measured (the contrast recheck's ratio and colors, or axe's own list of fixes).
                <p className="fg-a11y__reason fg-a11y__summary">{node.failureSummary}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function Findings({ title, group, findings, point }: { title: string; group: Group; findings: readonly A11yFinding[]; point: Point }) {
  if (findings.length === 0) return null;
  return (
    <section className="fg-a11y__group">
      <h3 className={`fg-a11y__group-title ${num.numeric}`}>
        {title} ({findings.length})
      </h3>
      <ul className="fg-a11y__findings" role="list">
        {findings.map((finding) => (
          <Finding key={finding.id} group={group} finding={finding} point={point} />
        ))}
      </ul>
    </section>
  );
}

/**
 * What axe found in the story of the trial this is rendered inside, re-run on demand. Its running count and pointed
 * nodes belong to that trial, so they start over when the trial it is inside changes.
 */
export function A11yPanel() {
  const trialId = useTrialId();
  return <TrialA11y key={trialId} trialId={trialId} />;
}

function AuditStatus({ connected, outcome, running }: { connected: boolean; outcome: A11yOutcome | null; running: boolean }) {
  const report = outcome?.ok ? outcome.report : null;
  const tally = report ? `${report.violations.length} violations · ${report.incomplete.length} to review · ${report.passes} passes` : null;
  return (
    <p className={tally && !running ? `fg-a11y__tally ${num.numeric}` : 'fg-a11y__note'} role="status">
      {!connected ? 'No frame is connected.' : running ? 'Running axe…' : outcome ? tally : 'Not checked yet.'}
    </p>
  );
}

function TrialA11y({ trialId }: { trialId: string }) {
  const frame = useTrialFrame(trialId);
  const [inFlight, setInFlight] = useState(0);
  const running = inFlight > 0;
  const audit = frame.audit;
  // One automatic run per connected frame, so opening the panel answers without being asked.
  const ran = useRef<typeof audit>(null);

  const start = useCallback((run: NonNullable<typeof audit>) => {
    setInFlight((n) => n + 1);
    void run().finally(() => setInFlight((n) => n - 1));
  }, []);

  useEffect(() => {
    if (!audit || ran.current === audit) return;
    ran.current = audit;
    start(audit);
  }, [audit, start]);

  const send = frame.send;
  const outcome = frame.a11y;
  // The pointer and focus sources belong to one connection: a replaced one (a reloaded frame under the same trial)
  // starts with neither, so nothing pointed at in the old story is sent to the new.
  const [pointedState, setPointedState] = useState<{ send: typeof send; pointed: Pointed }>({ send, pointed: NOTHING_POINTED });
  let pointed = pointedState.send === send ? pointedState.pointed : NOTHING_POINTED;
  // An item the current report no longer lists is dropped from its source, so a later report listing it again does
  // not light it up under a pointer that never came back.
  const hoverGone = pointed.hover !== null && resolveItem(outcome, pointed.hover) === null;
  const focusGone = pointed.focus !== null && resolveItem(outcome, pointed.focus) === null;
  if (hoverGone || focusGone) {
    pointed = { ...pointed, hover: hoverGone ? null : pointed.hover, focus: focusGone ? null : pointed.focus };
  }
  if (pointedState.send !== send || pointedState.pointed !== pointed) setPointedState({ send, pointed });

  const point = useCallback<Point>(
    (source, item) =>
      setPointedState((prev) => {
        const base = prev.send === send ? prev.pointed : NOTHING_POINTED;
        if (source === 'hover' && sameItem(base.hover, item)) return prev;
        const next: Pointed =
          source === 'hover'
            ? { ...base, hover: item, latest: item ? 'hover' : base.latest }
            : { ...base, focus: item, latest: item ? 'focus' : base.latest };
        return { send, pointed: next };
      }),
    [send],
  );

  // The most recently entered source wins while both stand; either alone stands for itself.
  const first = pointed.latest === 'focus' ? pointed.focus : pointed.hover;
  const shown = first ?? (pointed.latest === 'focus' ? pointed.hover : pointed.focus);
  const nodes = resolveItem(outcome, shown);
  const targetsKey = nodes ? JSON.stringify(nodes.map((node) => node.target)) : null;
  useEffect(() => {
    if (!send || targetsKey === null) return;
    send({ type: 'a11y.highlight', targets: JSON.parse(targetsKey) as string[][] });
    return () => send({ type: 'a11y.highlight', targets: [] });
  }, [send, targetsKey]);

  const rerun = () => {
    if (audit && !running) start(audit);
  };

  return (
    <div className="fg-a11y">
      <div className="fg-a11y__controls">
        <Button size="sm" onClick={rerun} disabled={!audit} loading={running}>
          {running ? 'Checking…' : 'Re-check'}
        </Button>
      </div>
      <AuditStatus connected={audit !== null} outcome={outcome} running={running} />
      {outcome && !outcome.ok ? (
        <p className="fg-a11y__note" role="alert">
          axe could not run: {outcome.message}
        </p>
      ) : null}
      {outcome?.ok ? (
        <>
          <Findings title="Violations" group="violations" findings={outcome.report.violations} point={point} />
          <Findings title="Needs review" group="incomplete" findings={outcome.report.incomplete} point={point} />
        </>
      ) : null}
    </div>
  );
}

/** The panel for the lab's focused trial, rendered as though inside that trial. */
function FocusedA11y() {
  const { focusedTrialId, trials, instruments } = useLabContext();
  const record = trials.find((trial) => trial.id === focusedTrialId);
  if (!record) return null;
  const instrument = instruments.find((i) => i.name === record.instrumentName);
  return (
    <section className="fg-a11y-focus" aria-label="Accessibility">
      <p className="fg-a11y__trial">{record.title ?? instrument?.title ?? record.instrumentName}</p>
      <TrialIdContext.Provider value={record.id}>
        <A11yPanel />
      </TrialIdContext.Provider>
    </section>
  );
}

/** The lab aside section showing the focused trial's accessibility audit. */
export const A11Y_SECTION: LabContribution = {
  id: 'fg-a11y',
  region: 'aside',
  item: { title: 'Accessibility', body: <FocusedA11y /> },
};
