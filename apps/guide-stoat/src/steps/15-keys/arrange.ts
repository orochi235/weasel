import { BETWEEN_GESTURES, createKeymapContribution } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';

/** Stoat's Arrange keymap. A opens it, and while it is open L, R, T, and B line the selection up on its left, right,
 *  top, or bottom edge. Its keys are live only while it is open, so B aligns bottoms here and adds a box outside it.
 *  The keymap may open mid-drag, but its keys edit the scene, so like Add box's B they wait until no gesture runs: an
 *  alignment written during a move would be undone by the move's release. */
export const ARRANGE = createKeymapContribution({
  id: 'arrange',
  label: 'Arrange',
  leader: key('A'),
  bindings: [
    { spec: { ...key('L'), phase: BETWEEN_GESTURES }, actionId: 'align.left', opts: { id: 'arrange.left' } },
    { spec: { ...key('R'), phase: BETWEEN_GESTURES }, actionId: 'align.right', opts: { id: 'arrange.right' } },
    { spec: { ...key('T'), phase: BETWEEN_GESTURES }, actionId: 'align.top', opts: { id: 'arrange.top' } },
    { spec: { ...key('B'), phase: BETWEEN_GESTURES }, actionId: 'align.bottom', opts: { id: 'arrange.bottom' } },
  ],
});
