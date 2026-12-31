/**
 * A lab's history and snapshot chords, as actions on the lab's registry, heard
 * by its key dispatcher. Each trial, and a lab with none, claims what its
 * chords step; a chord goes to the trial focus is in, and from outside every
 * trial to the lab's focused one.
 */

import { useLatest } from '@weasel-js/react';
import { type Action, ActionDisabledReason, type ActionsRegistry } from '@weasel-js/routing';
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { SNAPSHOT_SHORTCUT } from '../chrome/trialActions';
import { REDO_BINDINGS, UNDO_BINDINGS } from '../undo/useUndoKeys';
import { createKeyClaims, type KeyClaims } from './keyClaims';
import { owningTrial, useOwnsTrial } from './owningTrial';
import { registerActions } from './registerActions';

/** A chord a trial answers. */
export type LabChord = 'undo' | 'redo' | 'snapshot';

/** Every chord a trial can answer. */
export const LAB_CHORDS: readonly LabChord[] = ['undo', 'redo', 'snapshot'];

/** What one claimant answers: whether it takes `chord` now, and taking it. */
export interface ChordTarget {
  can: (chord: LabChord) => boolean;
  run: (chord: LabChord) => void;
  /** The chords it ever answers; a chord no claim lists has no action, so the lab lists no key for it. Default all
   *  three. */
  chords?: ReadonlySet<LabChord>;
}

/** Who a claim is for: a trial's id, or `null` for a lab with no trials. */
type Owner = string | null;

interface ChordClaim {
  owner: Owner;
  chords: readonly LabChord[];
  target: ChordTarget;
}

/** The chords some claim answers, in a fixed order and as one string, so a snapshot of them compares by value. */
function claimedChords(claims: Iterable<ChordClaim>): string {
  const any = new Set<LabChord>();
  for (const c of claims) for (const chord of c.chords) any.add(chord);
  return LAB_CHORDS.filter((chord) => any.has(chord)).join(' ');
}

type LabChords = KeyClaims<ChordClaim>;

export const LabChordsContext = createContext<LabChords | null>(null);
export const LabChordsProvider = LabChordsContext.Provider;

const keySpec = (shortcut: { key: string; shift?: boolean }) => ({
  kind: 'key' as const,
  key: shortcut.key,
  mods: { mod: true, ...(shortcut.shift ? { shift: true } : {}) },
});

/** The trial a key typed now belongs to: the lab's trial focus is in, else, from outside every one, the focused one.
 *  Focus is read where `root` is drawn, its shadow root or its document. */
function ownerNow(
  root: Element | null,
  focusedTrialId: string | null,
  owns: (id: string) => boolean,
): Owner {
  const tree = (root?.getRootNode() ?? document) as Document | ShadowRoot;
  return owningTrial(tree.activeElement, owns) ?? focusedTrialId;
}

/**
 * Registers the lab's chord actions on `registry` and returns what claims them. `focusedTrialId` is read as each
 * key lands. A claim with no trial answers only where no trial does. `root` is the lab's root element.
 */
export function useLabChordActions(
  registry: ActionsRegistry,
  focusedTrialId: string | null,
  root: Element | null = null,
): LabChords {
  const at = useLatest(root);
  const focused = useLatest(focusedTrialId);
  const owns = useLatest(useOwnsTrial());
  const [chords] = useState(() => createKeyClaims<ChordClaim>());
  const read = () => claimedChords(chords.all.keys());
  const claimed = useSyncExternalStore(chords.subscribe, read, read);
  useEffect(() => {
    if (!claimed) return;
    const answered = new Set(claimed.split(' '));
    const byOwner = (owner: Owner): ChordTarget | undefined => {
      let found: ChordTarget | undefined;
      for (const c of chords.all.keys()) if (c.owner === owner) found = c.target;
      return found;
    };
    const target = (): ChordTarget | undefined =>
      byOwner(ownerNow(at.current, focused.current, owns.current)) ?? byOwner(null);
    const enabled = (chord: LabChord) => () =>
      target()?.can(chord) ? true : ActionDisabledReason.NotApplicable;
    const immediate = (
      id: string,
      label: string,
      chord: LabChord,
      specs: Action['defaultBinding'],
    ): Action => ({
      id,
      label,
      defaultBinding: specs,
      enabled: enabled(chord),
      invoker: { timing: 'immediate', run: () => target()?.run(chord) },
    });
    const actions: Record<LabChord, Action> = {
      undo: immediate('lab.undo', 'Undo', 'undo', [...UNDO_BINDINGS]),
      redo: immediate('lab.redo', 'Redo', 'redo', [...REDO_BINDINGS]),
      snapshot: {
        id: 'lab.snapshot',
        label: 'Save snapshot',
        // Held, so a key repeat is the same press and saves nothing more. A text field has no use for Mod+S.
        defaultBinding: [
          { spec: { ...keySpec(SNAPSHOT_SHORTCUT), kind: 'keyHeld' }, opts: { inFields: true } },
        ],
        enabled: enabled('snapshot'),
        invoker: {
          timing: 'ongoing',
          start: () => {
            target()?.run('snapshot');
            return { onEnd: () => {} };
          },
        },
      },
    };
    return registerActions(
      registry,
      LAB_CHORDS.filter((c) => answered.has(c)).map((c) => actions[c]),
    );
  }, [registry, chords, at, focused, owns, claimed]);
  return chords;
}

/** Claims the lab's chords for `owner` while mounted: a trial's id, or `null` for a lab with no trials. `target`
 *  is read as each key lands, all but its `chords`, which claim again when they change. Outside a lab it does
 *  nothing. */
export function useLabChords(owner: Owner, target: ChordTarget | null): void {
  const chords = useContext(LabChordsContext);
  const latest = useLatest(target);
  const claimed = target !== null;
  const answers = LAB_CHORDS.filter((c) => target?.chords?.has(c) ?? true).join(' ');
  useEffect(() => {
    if (!chords || !claimed) return;
    return chords.claim({
      owner,
      chords: answers === '' ? [] : (answers.split(' ') as LabChord[]),
      target: {
        can: (chord) => latest.current?.can(chord) ?? false,
        run: (chord) => latest.current?.run(chord),
      },
    });
  }, [chords, owner, claimed, answers, latest]);
}
