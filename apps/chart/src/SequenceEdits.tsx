import {
  SEQ_ARROWS, SEQ_MULTI_SECTION, addBox, addSection, commitSequence, findStep, freshSeqId, removeBox, removeMarksOf, removeSection,
  rendererMeasure,
  setAutonumber, setMessageActivation, type SeqArrowName, type SeqFragment, type SequenceData, type SequenceSelection,
} from '@weasel-js/diagram';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Select } from '@weasel-js/ui/components/Select';
import type { ReactElement } from 'react';
import type { ChartScene } from './chartDocument';

/** Writes what `edit` makes of each of `sels`' sequences, all as one undo entry under `label`, leaving one it returns
 *  unchanged. */
export function commitSelected(
  scene: ChartScene, sels: readonly SequenceSelection[], edit: (sel: SequenceSelection) => SequenceData, label: string,
): void {
  scene.batch(label, () => {
    for (const sel of sels) {
      const data = edit(sel);
      if (data !== sel.data) commitSequence(scene as never, sel.root, data, label, { measure: rendererMeasure });
    }
  });
}

/** The fragments `sel` names. */
export const selectedFragments = (sel: SequenceSelection): SeqFragment[] =>
  sel.fragments.map((id) => findStep(sel.data.steps, id)).filter((f) => f?.kind === 'fragment');

/** Each of `ids` folded into `data` by `fn`, in turn. */
export const foldEach = (data: SequenceData, ids: readonly string[], fn: (d: SequenceData, id: string) => SequenceData): SequenceData =>
  ids.reduce(fn, data);

/** The name in `SEQ_ARROWS` message `id` is drawn with, or `null` for an arrow none names. */
export function arrowNameOf(data: SequenceData, id: string): SeqArrowName | null {
  const m = findStep(data.steps, id);
  if (m?.kind !== 'message') return null;
  const hit = Object.entries(SEQ_ARROWS).find(([, a]) => a.line === m.line && a.head === m.head
    && (('both' in a && a.both) === (m.both === true)) && (('async' in a && a.async) === (m.async === true)));
  return (hit?.[0] as SeqArrowName | undefined) ?? null;
}

/** What a picker over several selected items shows: the value they share, or Mixed when they differ. A shared `null` is
 *  a value the picker doesn't name, and shows nothing. Either way, choosing any value applies it to every item. */
export function shownOf<T>(values: readonly (T | null)[]): { selectedKey: T | null; mixed: boolean } {
  const first = values[0] ?? null;
  return values.every((v) => v === first) ? { selectedKey: first, mixed: false } : { selectedKey: null, mixed: true };
}

type End = 'none' | 'from' | 'to';
const ENDS: readonly { value: End; label: string }[] = [
  { value: 'none', label: 'Neither' }, { value: 'from', label: 'Sender' }, { value: 'to', label: 'Receiver' },
];

/** Whether one box already holds exactly `sel`'s participants. */
const alreadyBoxed = ({ data, participants }: SequenceSelection): boolean => (data.boxes ?? []).some((box) =>
  box.members.length === participants.length && box.members.every((id) => participants.includes(id)));

/** The boxes a selection names: a selected one, or one holding a selected participant. */
const boxesOf = ({ data, boxes, participants }: SequenceSelection) =>
  (data.boxes ?? []).filter((b) => boxes.includes(b.id) || b.members.some((m) => participants.includes(m)));

/** `sel`'s sequence with its selected heads drawn at the top. */
const uncreated = ({ data, participants }: SequenceSelection): SequenceData =>
  foldEach(data, participants, (d, id) => removeMarksOf(d, 'create', id));

/** The edits that act on what is selected in every sequence: numbering its messages, a message's activations, a
 *  fragment's sections, boxing participants, one box per sequence, and drawing a created head at the top again. An
 *  activation bar or a destruction is selected and deleted on the canvas. */
export function SequenceEdits({ scene, sels }: { scene: ChartScene; sels: readonly SequenceSelection[] }): ReactElement {
  const commit = (fn: (sel: SequenceSelection) => SequenceData, label: string) => commitSelected(scene, sels, fn, label);
  const numbered = sels.filter((sel) => sel.data.autonumber !== undefined).length;
  const fragments = sels.flatMap(selectedFragments);
  const messages = sels.flatMap((sel) => sel.messages.map((id) => findStep(sel.data.steps, id)).filter((m) => m?.kind === 'message'));
  const toBox = (sel: SequenceSelection) => sel.participants.length > 0 && !alreadyBoxed(sel);
  const activation = (key: 'activate' | 'deactivate', end: End) => commit(
    (sel) => foldEach(sel.data, sel.messages, (d, id) => setMessageActivation(d, id, { [key]: end === 'none' ? undefined : end })),
    key === 'activate' ? 'Start activation' : 'End activation',
  );
  return (
    <>
      <Checkbox
        isSelected={numbered === sels.length} indeterminate={numbered > 0 && numbered < sels.length}
        onChange={(on) => commit(({ data }) => (on && data.autonumber !== undefined ? data : setAutonumber(data, on ? 1 : undefined)), 'Number messages')}
      >
        Number messages
      </Checkbox>
      {messages.length > 0 && (
        <>
          <Select
            label="Activates" orientation="row" width="fit" options={ENDS}
            {...shownOf(messages.map((m) => m.activate ?? 'none'))} onSelectionChange={(end) => end !== null && activation('activate', end)}
          />
          <Select
            label="Deactivates" orientation="row" width="fit" options={ENDS}
            {...shownOf(messages.map((m) => m.deactivate ?? 'none'))} onSelectionChange={(end) => end !== null && activation('deactivate', end)}
          />
        </>
      )}
      {fragments.length > 0 && (
        <>
          <Button
            disabled={!fragments.some((f) => SEQ_MULTI_SECTION.has(f.type))}
            onClick={() => commit((sel) => foldEach(sel.data, sel.fragments, (d, id) => addSection(d, id)), 'Add section')}
          >
            Add section
          </Button>
          <Button
            disabled={!fragments.some((f) => f.sections.length > 1)}
            onClick={() => commit((sel) => selectedFragments(sel).reduce((d, f) => removeSection(d, f.id, f.sections.length - 1), sel.data), 'Remove section')}
          >
            Remove section
          </Button>
        </>
      )}
      {sels.some(toBox) && (
        <Button
          onClick={() => commit((sel) => (toBox(sel) ? addBox(sel.data, { id: freshSeqId(sel.data, 'b'), members: sel.participants }) : sel.data), 'Box participants')}
        >
          Box participants
        </Button>
      )}
      {sels.some((sel) => uncreated(sel) !== sel.data) && <Button onClick={() => commit(uncreated, 'Draw head at top')}>Draw head at top</Button>}
      {sels.some((sel) => boxesOf(sel).length > 0) && (
        <Button onClick={() => commit((sel) => foldEach(sel.data, boxesOf(sel).map((b) => b.id), removeBox), 'Remove box')}>Remove box</Button>
      )}
    </>
  );
}
