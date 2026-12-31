/**
 * The active fill and stroke, on the kit's `FillStrokeSwatch`. An edit in a
 * chip's paint editor, its None toggle, or Swap paints the active paint and,
 * through `setFill`/`setStroke`, the selection — live while it runs, one undo
 * entry when it ends.
 *
 * Keybindings (`createActivePaintsContribution`, `@weasel-js/editing`):
 *   D        reset to default — black stroke, white fill
 *   X        swap fill/stroke colors
 *   Shift+X  swap which swatch has focus
 *   /        set the last-focused swatch to none
 */
import type { ReactElement } from 'react';
import { useOngoingAction } from '@weasel-js/routing/react';
import type { Paint } from '@weasel-js/paint';
import type { DrawScene } from './drawDocument';
import { FillStrokeSwatch } from '@weasel-js/ui/components/FillStrokeSwatch';
import { useActivePaints, usePaintSelection } from '@weasel-js/editing';

export function ActiveSwatches({ scene }: { scene: Pick<DrawScene, 'batch'> }): ReactElement {
  const colors = useActivePaints();
  const edits = { fill: useOngoingAction('setFill'), stroke: useOngoingAction('setStroke') };
  const paintSelection = usePaintSelection(scene);

  const paint = (slot: 'fill' | 'stroke', next: Paint | null): void => {
    if (slot === 'fill') colors.setFill(next);
    else colors.setStroke(next);
  };

  return (
    <FillStrokeSwatch
      className="wd-active-swatches"
      fill={colors.fill}
      stroke={colors.stroke}
      target={colors.focused}
      onTargetChange={colors.setFocus}
      onInput={(slot, next) => {
        paint(slot, next);
        edits[slot].input({ paint: next });
      }}
      onChange={(slot, next) => {
        paint(slot, next);
        edits[slot].commit({ paint: next });
      }}
      onCancel={(slot) => edits[slot].cancel()}
      onToggleNone={(slot) => {
        colors.setFocus(slot);
        paintSelection({ [slot]: colors.toggleNone(slot) }, slot === 'fill' ? 'Set fill' : 'Set stroke');
      }}
      onSwap={() => paintSelection(colors.swap(), 'Swap fill and stroke')}
      shortcuts={{ none: '/', swap: 'X' }}
    />
  );
}
