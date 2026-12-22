import { useActionsRegistry } from '@weasel-js/core';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { useCallback, useContext, useSyncExternalStore } from 'react';
import { type LensSlotProps, readoutStatus, requestsOf } from '../sources/lensSource';
import { lensSides } from './compare';
import { requestsForSide, useLensResolution, useShownSource } from './LensSlot';
import { LENS_ACTION_IDS } from './lensActionDefs';
import { LensCellsContext } from './lensCells';
import type { LensReadout, LensSourceKind, LensView } from './lensTypes';
import { GRID_NEEDS } from './pixelGrid';

const subscribeEmpty = () => () => {};
const noGrid = () => false;

const SOURCE_TOGGLES: readonly { kind: LensSourceKind; label: string; id: string }[] = [
  { kind: 'live', label: 'Live', id: LENS_ACTION_IDS.live },
  { kind: 'pixels', label: 'Pixels', id: LENS_ACTION_IDS.pixels },
];

const VIEW_TOGGLES: readonly { view: LensView; label: string; id: string }[] = [
  { view: 'swap', label: 'Swap', id: LENS_ACTION_IDS.swap },
  { view: 'split', label: 'Split', id: LENS_ACTION_IDS.split },
  { view: 'difference', label: 'Difference', id: LENS_ACTION_IDS.difference },
];

const READOUT_TOGGLES: readonly { readout: LensReadout; label: string; id: string }[] = [
  { readout: 'token', label: 'Token', id: LENS_ACTION_IDS.token },
  { readout: 'contrast', label: 'Contrast', id: LENS_ACTION_IDS.contrast },
  { readout: 'grid', label: 'Grid', id: LENS_ACTION_IDS.grid },
];

/**
 * The strip on a lens: the source it actually shows (after any fallback, and
 * Pixels in Difference) and, with a comparison, what that is compared against. Its toggles trigger the
 * lens actions, so they act on the current lens.
 */
export function LensChrome<C>({
  lens,
  settings,
  sources,
  reticle,
  size,
  describe,
  onFocus,
  hostReadouts = false,
}: LensSlotProps<C> & {
  /** Called with this lens's id before a toggle fires, so the action lands on it. */
  onFocus?: (lensId: string) => void;
  /** Whether the host draws Token and Contrast (`renderReadouts`). Without, their toggles are left out unless on. */
  hostReadouts?: boolean;
}) {
  const registry = useActionsRegistry();
  const cells = useContext(LensCellsContext);
  const actionIds = () =>
    registry
      ?.list()
      .map((action) => action.id)
      .join('\n') ?? '';
  const registered = new Set(
    useSyncExternalStore(registry?.subscribe ?? subscribeEmpty, actionIds, actionIds).split('\n'),
  );
  // The toggles say which source the lens is set to; the label says what it shows.
  const { source } = useLensResolution(settings.source, sources);
  const shown = useShownSource(settings, sources);
  const difference = settings.compare !== null && settings.view === 'difference';
  const shownRequests = shown.source ? requestsOf(shown.source, lens, settings, reticle, size) : [];
  const shownLabels = () =>
    (difference
      ? shownRequests
      : lensSides(settings).flatMap((side) => requestsForSide(shownRequests, side))
    )
      .map((r) => shown.source?.label(r) ?? '')
      .join(' · ');
  // A routed source can hand a still lens to another region, which changes the label and nothing else.
  const subscribeShown = useCallback(
    (fn: () => void) => shown.source?.subscribe(fn) ?? (() => {}),
    [shown.source],
  );
  const readCells = !difference && cells;
  const labels = useSyncExternalStore(
    readCells ? readCells.subscribe : subscribeShown,
    readCells ? readCells.labels : shownLabels,
    shownLabels,
  );
  const gridOk = useSyncExternalStore(
    readCells ? readCells.subscribe : subscribeEmpty,
    readCells ? readCells.gridFits : noGrid,
    noGrid,
  );
  const readoutToggles = READOUT_TOGGLES.filter(
    (t) =>
      settings.readouts.includes(t.readout) ||
      readoutStatus(t.readout, hostReadouts, sources) === true,
  );
  const at = { lensId: lens.lensId, reticle, source: shown.source?.kind ?? null };
  const fire = (id: string | undefined): void => {
    if (id === undefined || !registered.has(id)) return;
    onFocus?.(lens.lensId);
    registry?.trigger(id);
  };
  return (
    <div className="lk-lens-chrome">
      <span className="lk-lens-chrome__label">
        {labels || (difference ? shown.reason : null) || 'No source'}
      </span>
      {settings.compare !== null ? (
        <span className="lk-lens-chrome__compare">{describe(settings.compare, at)}</span>
      ) : null}
      <span className="lk-lens-chrome__toggles">
        <SegmentedBar
          aria-label="Source"
          size="sm"
          variant="minimal"
          items={SOURCE_TOGGLES.map((t) => ({
            value: t.kind,
            label: t.label,
            disabled: !registered.has(t.id),
          }))}
          value={source?.kind ?? null}
          // The pressed source may be a fallback for the one wanted, so pressing it again still asks for it.
          allowDeselect
          onChange={(next) =>
            fire(SOURCE_TOGGLES.find((t) => t.kind === (next ?? source?.kind))?.id)
          }
        />
        {readoutToggles.length > 0 ? (
          <SegmentedBar
            aria-label="Readouts"
            mode="multiple"
            size="sm"
            variant="minimal"
            items={readoutToggles.map((t) => ({
              value: t.readout,
              disabled: !registered.has(t.id),
              label:
                t.readout === 'grid' && settings.readouts.includes('grid') && !gridOk
                  ? GRID_NEEDS
                  : t.label,
            }))}
            value={settings.readouts}
            sweep
            // Each readout is its own toggle action, fired once for each one a press, a solo or a sweep step moves.
            onChange={(next) => {
              for (const t of READOUT_TOGGLES)
                if (next.includes(t.readout) !== settings.readouts.includes(t.readout)) fire(t.id);
            }}
          />
        ) : null}
        {settings.compare !== null ? (
          <SegmentedBar
            aria-label="View"
            size="sm"
            variant="minimal"
            items={VIEW_TOGGLES.map((t) => ({
              value: t.view,
              label: t.label,
              disabled: !registered.has(t.id),
            }))}
            value={settings.view}
            onChange={(next) => fire(VIEW_TOGGLES.find((t) => t.view === next)?.id)}
          />
        ) : null}
      </span>
    </div>
  );
}
