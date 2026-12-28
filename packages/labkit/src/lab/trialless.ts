import * as groups from '@weasel-js/core/groups';
import { useDeferredValue, useMemo } from 'react';
import type { LabContribution } from '../chrome/labTypes';
import { icon } from '../icons.gen';
import type { InstrumentList } from '../instrument/types';
import {
  type MountTrialHistory,
  type TrialHistorySource,
  useMountedHistory,
} from '../trial/trialHistory';
import { REDO_SHORTCUT, UNDO_SHORTCUT } from '../undo/useUndoKeys';
import type { ChordTarget, LabChord } from './labChords';
import type { LabProps } from './labProps';

const NO_INSTRUMENTS: InstrumentList = [];

/** `props` with `instruments` and `opening` filled in: none, and the first of them. */
export function withInstruments(
  props: LabProps,
): LabProps & { instruments: InstrumentList; opening: readonly string[] } {
  const instruments = props.instruments ?? NO_INSTRUMENTS;
  const first = instruments[0]?.name;
  return {
    ...props,
    instruments,
    opening: props.opening ?? (first === undefined ? [] : [first]),
  };
}

function historyItems(
  history: TrialHistorySource,
  canUndo: boolean,
  canRedo: boolean,
): LabContribution[] {
  return [
    {
      id: 'lab.undo',
      region: 'header',
      group: groups.history,
      item: {
        icon: icon('core:undo'),
        label: 'Undo',
        shortcut: UNDO_SHORTCUT,
        disabled: !canUndo,
        onActivate: () => history.undo(),
      },
    },
    {
      id: 'lab.redo',
      region: 'header',
      group: groups.history,
      item: {
        icon: icon('core:redo'),
        label: 'Redo',
        shortcut: REDO_SHORTCUT,
        disabled: !canRedo,
        onActivate: () => history.redo(),
      },
    },
  ];
}

const HISTORY_CHORDS: ReadonlySet<LabChord> = new Set(['undo', 'redo']);

/** The lab's Undo and Redo chords, stepping `history`. */
function historyChords(history: TrialHistorySource): ChordTarget {
  return {
    chords: HISTORY_CHORDS,
    can: (chord) => (chord === 'undo' ? history.canUndo() : chord === 'redo' && history.canRedo()),
    run: (chord) => {
      if (chord === 'undo') history.undo();
      else if (chord === 'redo') history.redo();
    },
  };
}

/**
 * A lab with no trials stands in for the trial as the slot `useTrialHistory` hands a history to: the history mounted
 * last gets Undo and Redo at the start of the lab's header, and Mod+Z and Shift+Mod+Z. `mount` is null in a lab that
 * has trials, whose own slots take histories instead.
 */
export function useTriallessHistory(
  trialless: boolean,
  labChrome: readonly LabContribution[] | undefined,
): {
  mount: MountTrialHistory | null;
  labChrome: readonly LabContribution[] | undefined;
  chords: ChordTarget | null;
} {
  const { mount, history } = useMountedHistory();
  const held = trialless ? history : null;
  // Drawn a render later. A page can mount, and hand its history over, inside the resize notice that told the lab's split
  // its size; Undo and Redo wrapping the header there would resize the body in the same notice, a ResizeObserver loop.
  const shown = useDeferredValue(held);
  const canUndo = shown?.canUndo() ?? false;
  const canRedo = shown?.canRedo() ?? false;
  const merged = useMemo(
    () => (shown ? [...historyItems(shown, canUndo, canRedo), ...(labChrome ?? [])] : labChrome),
    [shown, canUndo, canRedo, labChrome],
  );
  const chords = useMemo(() => (held ? historyChords(held) : null), [held]);
  return { mount: trialless ? mount : null, labChrome: merged, chords };
}
