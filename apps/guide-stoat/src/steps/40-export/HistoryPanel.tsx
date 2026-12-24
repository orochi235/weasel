import { useEffect, useState } from 'react';
import type { HistoryStep, Scene } from '@weasel-js/core';
import { HistoryList } from '@weasel-js/ui/components/HistoryList';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer>;

/** What a history step did, as "undo: Recolor", or its kind alone when it carries no entries, as a clear does. */
const describe = ({ kind, entries }: HistoryStep) => (
  entries.length === 0 ? kind : `${kind}: ${entries.map((e) => e.label).join(', ')}`
);

/** The scene's undo history, as the kit's history list: applied entries, then redoable ones. Picking an entry steps
 *  to just after it. */
export function HistoryPanel({ scene }: { scene: StoatScene }) {
  const [last, setLast] = useState('none');
  // `subscribe` says that something changed; `observe` says what.
  useEffect(() => scene.history.observe((step) => setLast(describe(step))), [scene]);
  // The state before the first entry has no entry of its own, so the list gets a row for it.
  const entries = [
    { id: 'start', label: 'Start of history' },
    ...scene.historyEntries().map((entry) => ({ id: String(entry.id), label: entry.label })),
  ];
  return (
    <>
      <HistoryList entries={entries} current={scene.historyIndex()} onJump={(index) => scene.jumpToHistoryIndex(index)} />
      <output className="stoat-last-step" aria-label="Last step">Last step: {last}</output>
    </>
  );
}
