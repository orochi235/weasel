import { useLatest } from '@weasel-js/react';
import { type UseSceneTextEditReturn, useSceneTextEdit } from '@weasel-js/text-tools';
import { useCharacterChrome } from '@weasel-js/ui-canvas/components/inspector/CharacterOptions';
import { useEffect, useRef } from 'react';
import type { DrawScene } from './drawDocument';
import type { ModeMachine } from '@weasel-js/modes';
import { enterModeOn } from '@weasel-js/modes';

const TEXT_EDIT = 'text-edit';

const inModeOn = (machine: ModeMachine, id: string): boolean =>
  machine.registry.current().id === TEXT_EDIT && machine.getActiveTargetId() === id;

/**
 * The text edit over the canvas. The edit is the owner of "is a text edit open": the machine's
 * `text-edit` mode is entered as an edit opens and left as it closes, whatever opened or closed
 * it. `host` is the workspace element the contenteditable overlay mounts in; it may be null
 * until the workspace has mounted, which is before any edit can start.
 */
export function useTextEditSession(
  scene: DrawScene,
  host: HTMLElement | null,
  machine: ModeMachine,
): UseSceneTextEditReturn & { characterOwner: string } {
  /** The node the open edit is on, as the edit last reported it. */
  const open = useRef<string | null>(null);

  const { owner, isEditorChrome } = useCharacterChrome();
  const textEdit = useSceneTextEdit(scene, host, {
    isEditorChrome,
    // Escape out of a text edit keeps the text, as in every comparable
    // editor; losing a paragraph to a stray key is the worse failure.
    escape: 'commit',
    // A sticky note's `background` still paints with no text, so only a bare box goes.
    dropEmpty: (node) => !node.data.background,
    onStart: (id) => {
      // Entering can leave another mode first, and nothing is open on this node until it has.
      enterModeOn(machine, TEXT_EDIT, id);
      open.current = id;
    },
    onEnd: (id) => {
      open.current = null;
      if (inModeOn(machine, id)) machine.exitMode();
    },
  });

  // The one end the edit does not decide: the mode left under it (the breadcrumb's exit), which
  // would leave the editor over the canvas swallowing keystrokes. Commit it, as Escape does.
  const edit = useLatest(textEdit);
  useEffect(() => machine.registry.subscribe(() => {
    if (open.current !== null && !inModeOn(machine, open.current)) edit.current.commitEdit();
  }), [machine, edit]);

  return { ...textEdit, characterOwner: owner };
}
