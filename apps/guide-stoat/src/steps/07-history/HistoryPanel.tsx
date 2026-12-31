import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Scene } from '@weasel-js/core';
import type { HistoryStep } from '@weasel-js/history';
import { HistoryList } from '@weasel-js/ui/components/HistoryList';

/** What a history step did, as "undo: Recolor", or its kind alone when it carries no entries, as a clear does. */
const describe = ({ kind, entries }: HistoryStep) => (
  entries.length === 0 ? kind : `${kind}: ${entries.map((e) => e.label).join(', ')}`
);

/** The scene's undo history, as the kit's history list: applied entries, then redoable ones. Picking an entry steps
 *  to just after it. */
export function HistoryPanel<TData, TLayer extends string>({ scene }: { scene: Scene<TData, TLayer> }) {
  // The rows are read from the scene, so the panel renders again on every change to it, whoever its parent is.
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // `subscribe` says that something changed; `observe` says what. A report is kept with the scene it came from, so a
  // new scene starts at none.
  const [last, setLast] = useState<{ scene: Scene<TData, TLayer>; text: string } | null>(null);
  useEffect(() => scene.history.observe((step) => setLast({ scene, text: describe(step) })), [scene]);
  // The state before the first entry has no entry of its own, so the list gets a row for it.
  const entries = [
    { id: 'start', label: 'Earliest retained state' },
    ...scene.historyEntries().map((entry) => ({ id: String(entry.id), label: entry.label })),
  ];
  return (
    <>
      <HistoryList entries={entries} current={scene.historyIndex()} onJump={(index) => scene.jumpToHistoryIndex(index)} />
      <output className="stoat-last-step" aria-label="Last step">Last step: {last?.scene === scene ? last.text : 'none'}</output>
    </>
  );
}
