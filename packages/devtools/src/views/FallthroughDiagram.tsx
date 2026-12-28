import { useId, type ReactNode } from 'react';
import type {
  DispatchRecord,
  DispatchRecordInput,
  DroppedCandidate,
  PlacedBy,
  RankedCandidate,
  RankedPass,
  RecordCandidate,
  WalkSkipped,
  WalkStep,
} from '@weasel-js/core/routing';
import { Badge } from '@weasel-js/ui/components/Badge';
import { Code } from '@weasel-js/ui/components/Code';
import { GestureRoute } from './GestureRoute';
import { KeyCap, KeySequence } from '@weasel-js/ui/components/Keycaps';
import { heldMods, modLegends } from './modLegends';
import { keyName } from './keyName';
import { SETTLED_BY } from './skipped';
import s from './FallthroughDiagram.module.css';

function placedByLabel(p: PlacedBy): string {
  return p.step === 'specificity' ? `specificity · ${p.part}` : p.step;
}

function walkLabel(w: WalkStep): ReactNode {
  switch (w.kind) {
    case 'fired': return 'fired';
    case 'would-fire': return 'would fire';
    case 'declined': return <>declined: {w.reason}</>;
    // An ongoing action's empty handle or an immediate one's `'pass'`: the record does not say which.
    case 'empty-handle': return 'passed on';
    case 'wrong-stage': return 'wrong stage';
    case 'misbound': return 'misbound';
    case 'duplicate': return 'duplicate';
    case 'no-such-action': return 'no such action';
    case 'not-asked': return 'not asked';
    case 'outranked': return 'outranked';
  }
}

const isWinner = (w: WalkStep) => w.kind === 'fired' || w.kind === 'would-fire';

function InputLine({ input, predicted }: { input: DispatchRecordInput; predicted: boolean }) {
  const mods = heldMods(input.modifiers);
  return (
    <dl className={s.input} aria-label="Input">
      <div className={s.field}>
        <dt>Event</dt>
        <dd>{input.eventKind}</dd>
      </div>
      {input.key !== undefined && (
        <div className={s.field}>
          <dt>Key</dt>
          <dd data-key={input.key}>
            <KeyCap label={keyName(input.key)} />
          </dd>
        </div>
      )}
      {input.code !== undefined && (
        <div className={s.field}><dt>Physical key</dt><dd>{input.code}</dd></div>
      )}
      <div className={s.field}>
        <dt>Modifiers</dt>
        <dd>{mods.length > 0 ? <KeySequence keys={modLegends(mods)} /> : 'none'}</dd>
      </div>
      {input.viewId !== null && (
        <div className={s.field}>
          <dt>View</dt>
          <dd>{input.viewId}</dd>
        </div>
      )}
      {input.mode !== undefined && (
        <div className={s.field}>
          <dt>Mode</dt>
          <dd>{input.mode}</dd>
        </div>
      )}
      {predicted && (
        <div className={s.field}>
          <dt className={s.srOnly}>Status</dt>
          <dd><Badge size="xs" emphasis="high" variant="subtle">predicted</Badge></dd>
        </div>
      )}
    </dl>
  );
}

function Routes({ candidate }: { candidate: RecordCandidate }) {
  if (candidate.routes.length === 0) return <span className={s.muted}>no route form</span>;
  return (
    <span className={s.routes}>
      {candidate.routes.map((r, i) => <GestureRoute key={i} route={r} size="sm" />)}
    </span>
  );
}

/** The heads of {@link Identity}'s cells. */
function IdentityHeads() {
  return <><th>Action</th><th>Owner</th></>;
}

/** Which binding a row is: its action and the tool or contribution that declared it. Every stage leads with these
 *  cells, since two contributions binding one action differ only by owner and a later stage can reorder them. */
function Identity({ candidate }: { candidate: RecordCandidate }) {
  return (
    <>
      <td><Code size="sm">{candidate.actionId}</Code></td>
      <td className={candidate.ownerId === null ? s.muted : undefined}>{candidate.ownerId ?? 'action'}</td>
    </>
  );
}

function Stage({ title, note, filter, children }: {
  title: string;
  note?: ReactNode;
  filter?: DroppedCandidate['filter'];
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <section className={s.stage} aria-labelledby={id} data-filter={filter} tabIndex={0}>
      <h3 className={s.stageTitle}>
        <span id={id}>{title}</span>
        {note && <span className={s.note}>{note}</span>}
      </h3>
      {children}
    </section>
  );
}

function MatchedStage({ matched }: { matched: readonly RecordCandidate[] }) {
  return (
    <Stage title="Matched" note="every binding that fits the input">
      <table className={s.table}>
        <thead>
          <tr><IdentityHeads /><th>Route</th><th>Tier</th></tr>
        </thead>
        <tbody>
          {matched.map((c, i) => (
            <tr key={i}>
              <Identity candidate={c} />
              <td><Routes candidate={c} /></td>
              <td>{c.scope}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Stage>
  );
}

function dropReason(d: DroppedCandidate): ReactNode {
  if (d.filter === 'ineligible') return <><Code size="sm" variant="plain">{d.rule}</Code> does not hold</>;
  return d.owner !== undefined
    ? <>barred by the exclusive claim of <Code size="sm" variant="plain">{d.owner}</Code></>
    : 'barred by an exclusive claim';
}

function FilterBand({ title, filter, dropped }: {
  title: string;
  filter: DroppedCandidate['filter'];
  dropped: readonly DroppedCandidate[];
}) {
  const mine = dropped.filter((d) => d.filter === filter);
  if (mine.length === 0) return <Stage title={title} filter={filter} note="dropped nothing" />;
  return (
    <Stage title={title} filter={filter} note="dropped">
      <table className={s.table}>
        <thead>
          <tr><IdentityHeads /><th>Route</th><th>Why</th></tr>
        </thead>
        <tbody>
          {mine.map((d, i) => (
            <tr key={i}>
              <Identity candidate={d.candidate} />
              <td><Routes candidate={d.candidate} /></td>
              <td>{dropReason(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Stage>
  );
}

const PASS_TITLES: Record<RankedPass, string> = {
  all: 'Ranked',
  keymap: 'Ranked in the keymap',
  outside: 'Ranked outside the keymap',
};

const skippedNote = (skipped: WalkSkipped): string => `not walked: ${SETTLED_BY[skipped]}`;

/** The ranked candidates split into the passes that ranked them, in walk order. */
function passesOf(ranked: readonly RankedCandidate[]): { pass: RankedPass; rows: RankedCandidate[] }[] {
  const out: { pass: RankedPass; rows: RankedCandidate[] }[] = [];
  for (const r of ranked) {
    const last = out.at(-1);
    if (last && last.pass === r.pass) last.rows.push(r);
    else out.push({ pass: r.pass, rows: [r] });
  }
  return out;
}

function RankedStage({ ranked, skipped }: { ranked: readonly RankedCandidate[]; skipped: WalkSkipped | undefined }) {
  if (ranked.length === 0) {
    return <Stage title="Ranked" note={skipped !== undefined ? skippedNote(skipped) : 'nothing survived the filters'} />;
  }
  return <>{passesOf(ranked).map(({ pass, rows }, i) => <RankedPassStage key={i} pass={pass} ranked={rows} />)}</>;
}

/** One pass's ranking, numbered from 1: each pass ranks afresh. */
function RankedPassStage({ pass, ranked }: { pass: RankedPass; ranked: readonly RankedCandidate[] }) {
  return (
    <Stage title={PASS_TITLES[pass]} note="highest first, with what the walk did at each">
      <table className={s.table}>
        <thead>
          <tr>
            <th className={s.num}>#</th><IdentityHeads /><th>Placed by</th><th>Walk</th>
            <th>Tier</th><th>Specificity<span className={s.srOnly}> (target, modifiers, phase, exact)</span></th><th>Rule</th><th>Route</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((r, i) => {
            const c = r.candidate;
            const winner = isWinner(r.walk);
            return (
              <tr
                key={i}
                className={winner ? s.winner : undefined}
                data-walk={r.walk.kind}
                data-winner={winner || undefined}
              >
                <td className={s.num}>{i + 1}</td>
                <Identity candidate={c} />
                <td>
                  <Badge size="xs" variant="outline" emphasis={r.placedBy.step === 'first' ? 'low' : undefined} grade={r.placedBy.step === 'first' ? undefined : 'warn'}>
                    {placedByLabel(r.placedBy)}
                  </Badge>
                </td>
                <td className={s.walk} data-walk={r.walk.kind}>{walkLabel(r.walk)}</td>
                <td>{c.scope}</td>
                <td className={s.num}>{c.specificity.join(' ')}</td>
                <td>{c.eligible ? <Code size="sm" variant="plain">{c.eligible}</Code> : <span className={s.muted}>none</span>}</td>
                <td><Routes candidate={c} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Stage>
  );
}

/** Props for {@link FallthroughDiagram}. */
export interface FallthroughDiagramProps {
  record: DispatchRecord;
  className?: string;
}

/**
 * One dispatch drawn top to bottom: the input, every binding it matched, what
 * the claim and eligibility filters dropped, and the ranked survivors with the
 * step that placed each one and what the walk did with it. Each row that fired
 * (several, where a hover broadcasts) carries `data-winner`.
 */
export function FallthroughDiagram({ record, className }: FallthroughDiagramProps) {
  const cls = className ? `${s.diagram} ${className}` : s.diagram;
  return (
    <div className={cls} data-outcome={record.outcome} data-predicted={record.predicted || undefined}>
      <InputLine input={record.input} predicted={record.predicted} />
      {record.matched.length === 0 ? (
        <p className={s.nothing}>{record.skipped !== undefined ? skippedNote(record.skipped) : 'Nothing matched this input.'}</p>
      ) : (
        <>
          <MatchedStage matched={record.matched} />
          <FilterBand title="Claim" filter="claim" dropped={record.dropped} />
          <FilterBand title="Eligibility" filter="ineligible" dropped={record.dropped} />
          <RankedStage ranked={record.ranked} skipped={record.skipped} />
        </>
      )}
    </div>
  );
}
