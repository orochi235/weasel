import { inferredNodeProperties } from '@weasel-js/core';
import { useOngoingAction } from '@weasel-js/routing/react';
import { AnchorFields } from '@weasel-js/ui-canvas/components/inspector/AnchorFields';
import { HistoryList } from '@weasel-js/ui/components/HistoryList';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import { SwatchStrip } from '@weasel-js/ui/components/SwatchStrip';
import { byteHex, parseColorBytes, solidColorOf } from '@weasel-js/paint';
import { type ReactElement, useCallback, useSyncExternalStore } from 'react';
import { CSS_LENGTH_UNITS } from '@weasel-js/quantity';
import { LayersContent } from './LayersPanel';
import { DRAW_NODE_ROUTING, drawKindLabel } from './nodeKinds';
import { DEFAULT_BG_COLOR } from './docPersistence';
import { DRAW_FEATURES } from './drawFeatures';
import { WD_RENDERERS } from './paintRenderers';
import { useSurfaceHost } from './surfaces/hostContext';
import { useActivePaints, type ActivePaint } from '@weasel-js/editing';

/** The selection's anchor and properties: what the Properties asset shows while no document row is picked. */
export function SelectionProperties(): ReactElement {
  const host = useSurfaceHost();
  return (
    <>
      <AnchorFields accepts={CSS_LENGTH_UNITS} unit="px" />
      <SelectionPanel
        scene={host.scene}
        selection={host.selection}
        features={DRAW_FEATURES}
        properties={inferredNodeProperties}
        routing={DRAW_NODE_ROUTING}
        kindLabel={drawKindLabel}
        renderers={WD_RENDERERS}
        emptyState={<em className="wd-no-selection">No selection</em>}
      />
    </>
  );
}

/** Every undo entry, the current one marked; picking one jumps there. The scene refuses a jump while a journal is
 *  open, as in a mode or a text edit, so the rows are disabled then. */
export function HistoryEntries(): ReactElement {
  const { scene } = useSurfaceHost();
  const subscribe = useCallback((fn: () => void) => scene.subscribe(fn), [scene]);
  useSyncExternalStore(subscribe, () => scene.getVersion());
  return (
    <HistoryList
      entries={[
        { id: '__initial__', label: 'Initial' },
        ...scene.historyEntries().map((e) => ({ id: e.id, label: e.label })),
      ]}
      current={scene.historyIndex()}
      onJump={(index) => scene.jumpToHistoryIndex(index)}
      disabled={scene.history.activeJournal?.() != null}
      disabledReason="Finish the open edit to jump through history"
    />
  );
}

/** The palette: a click paints the focused slot, a shift- or right-click the other one. */
export function PaletteSwatches(): ReactElement {
  const colors = useActivePaints();
  const edits = { fill: useOngoingAction('setFill'), stroke: useOngoingAction('setStroke') };
  const other = colors.focused === 'fill' ? 'stroke' : 'fill';
  // Each lands on the active paint and on the selection.
  const apply = (slot: 'fill' | 'stroke', v: string | null): void => {
    const paint: ActivePaint = v === null ? null : { kind: 'solid', color: v };
    if (slot === 'fill') colors.setFill(paint);
    else colors.setStroke(paint);
    edits[slot].commit(v === null ? { paint: null } : { color: v });
  };
  const focusedPaint = colors.focused === 'fill' ? colors.fill : colors.stroke;
  return (
    <SwatchStrip
      aria-label="Palette"
      value={focusedPaint === null ? null : solidColorOf(focusedPaint)}
      columns={10}
      onSelect={(v) => apply(colors.focused, v)}
      onAltSelect={(v) => apply(other, v)}
    />
  );
}

/** The document's nodes, front to back, over the host's scene. */
export function DocumentLayers(): ReactElement {
  const host = useSurfaceHost();
  return (
    <LayersContent
      scene={host.scene}
      selection={host.selection}
      measurements={host.measurements}
      backgroundColor={host.backgroundColor}
      docSelected={host.docSelected}
      setDocSelected={host.setDocSelected}
    />
  );
}

/** The document background as the `#rrggbbaa` an alpha color leaf holds: a CSS color converted, one that cannot be
 *  read shown as the default white. */
export const backgroundHex = (color: string): string => {
  try {
    return `#${parseColorBytes(color).map(byteHex).join('')}`;
  } catch {
    return backgroundHex(DEFAULT_BG_COLOR);
  }
};
