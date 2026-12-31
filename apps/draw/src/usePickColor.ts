import { useActionsRegistry } from '@weasel-js/routing/react';
import { paintSelectionThrough, useActivePaints } from '@weasel-js/editing';

/**
 * What a picked color does, wherever it was picked — the eyedropper tool or a
 * click inside the loupe. A pick is the swatch edit arriving from a different
 * control: it sets the focused paint and, through the same action the swatch
 * dispatches, paints the selection with that paint, alpha included.
 */
export function usePickColor(): (hex: string) => void {
  const colors = useActivePaints();
  const actions = useActionsRegistry();
  return (hex: string) => {
    const slot = colors.focused;
    paintSelectionThrough(actions, { [slot]: colors.setFocusedColor(hex) });
  };
}
