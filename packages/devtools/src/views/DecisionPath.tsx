/** The path one input took, as a powerline: the input, the owner and action of each binding that fired (several, where
 *  a hover broadcasts) or what settled it with none asked, and whether it was handled. */
import type { ReactElement } from 'react';
import type { DispatchRecord } from '@weasel-js/core/routing';
import { Badge } from '@weasel-js/ui/components/Badge';
import { Powerline } from '@weasel-js/ui/components/Powerline';
import { inputChord } from './inputChord';
import { SETTLED_BY } from './skipped';

const inputText = ({ input }: DispatchRecord): string => `${input.eventKind} ${inputChord(input)}`.trimEnd();

export function DecisionPath({ record }: { record: DispatchRecord }): ReactElement {
  const winners = record.ranked.filter((r) => r.walk.kind === 'fired' || r.walk.kind === 'would-fire');
  return (
    <Powerline size="sm" variant="subtle" aria-label="Decision path">
      <Badge grade="info" endCap="chevron">{inputText(record)}</Badge>
      {winners.length > 0 ? winners.flatMap((w, i) => [
        <Badge key={`owner${i}`} emphasis="low" endCap="chevron">{w.candidate.ownerId ?? 'action'}</Badge>,
        <Badge key={`action${i}`} emphasis="high" endCap="chevron">{w.candidate.actionId}</Badge>,
      ]) : (
        <Badge emphasis="low" endCap="chevron">
          {record.skipped !== undefined ? SETTLED_BY[record.skipped] : `${record.ranked.length} ranked, none fired`}
        </Badge>
      )}
      {record.outcome === 'handled'
        ? <Badge grade="success">{record.predicted ? 'would handle' : 'handled'}</Badge>
        : <Badge grade="danger">{record.predicted ? 'would not handle' : 'unhandled'}</Badge>}
    </Powerline>
  );
}
