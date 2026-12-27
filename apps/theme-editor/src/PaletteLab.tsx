import { Lab, type LabContribution } from '@weasel-js/labkit';
import { LABS, PALETTE_LAB } from '@shared/labs';
import { PropertyField, PropertyPanel } from '@weasel-js/ui/components/Properties';
import { useEffect, useMemo, useState } from 'react';
import { PresetBar } from './PresetBar';
import { SwatchPanel } from './SwatchPanel';
import {
  INITIAL,
  liveHistory,
  loadLive,
  loadSaved,
  persistLive,
  type LabState,
  type Preset,
  SURFACES,
  type SurfaceKey,
} from './presets';
import { HistorySlot } from './HistorySlot';
import { useLabHistory } from './useLabHistory';
import styles from './PaletteLab.module.css';
import { PalettePreview } from './PalettePreview';
import { AnchorList } from './AnchorList';
import { ConstraintsPanel, type SetConstraint } from './palette/ConstraintsPanel';
import { infeasibility } from './palette/unmetGates';
import { generate, type Anchor, type Constraints } from '@weasel-js/theme/engine';
import { icon } from './icons.gen';

export function PaletteLab() {
  // Restored once, at mount: an HMR bounce or a reload should not cost the
  // configuration someone was in the middle of building.
  const [initial] = useState<LabState>(() => loadLive() ?? INITIAL);
  const history = useLabHistory<LabState>(initial, liveHistory);
  const { state, update, committed } = history;
  const [saved, setSaved] = useState<readonly Preset[]>(loadSaved);
  const { c, surfaceKey, anchors } = state;

  const setter = (send: typeof update): SetConstraint => (key, value) => send({ ...committed, c: { ...committed.c, [key]: value } }, `c.${key}`);
  const setSurfaceKey = (next: SurfaceKey) => update({ ...committed, surfaceKey: next }, 'surface');
  // Each anchor operation keys its own step, so a pin, an unpin and an edit never coalesce into one.
  const setAnchors = (next: readonly Anchor[], key: string) => update({ ...committed, anchors: next }, `anchors.${key}`);
  const previewAnchors = (next: readonly Anchor[]) => history.preview({ ...committed, anchors: next });

  const constraints = useMemo<Constraints>(
    () => ({ ...c, surface: SURFACES[surfaceKey], anchors }),
    [c, surfaceKey, anchors],
  );

  const palette = useMemo(() => generate(constraints), [constraints]);
  const report = palette.feasible ? null : infeasibility(constraints, palette);

  const [unkept, setUnkept] = useState(false);
  useEffect(() => {
    let live = true;
    void persistLive(committed).then((ok) => live && setUnkept(!ok));
    return () => {
      live = false;
    };
  }, [committed]);

  const labChrome = useMemo<readonly LabContribution[]>(
    () => [
      {
        id: 'reset',
        region: 'header',
        item: { icon: icon('ui:reset'), label: 'Reset', showLabel: true, onActivate: () => update(INITIAL, 'reset') },
      },
    ],
    [update],
  );

  return (
    <Lab title="Palette lab" pages={LABS} path={PALETTE_LAB.href} labChrome={labChrome}>
      <HistorySlot history={history.history} />
      <div className={styles.frame}>
      <div className={styles.page}>
      <div className={styles.layout}>
        <aside className={styles.controls}>
          <PropertyPanel title="Constraints">
            <ConstraintsPanel
              c={c}
              onSet={setter(update)}
              onInput={setter(history.input)}
              onCancel={history.cancelInput}
              setRows={
                <PropertyField
                  kind="enum"
                  control="toggle"
                  label="Surface"
                  value={surfaceKey}
                  options={[
                    { value: 'dark', label: 'Dark' },
                    { value: 'light', label: 'Light' },
                  ]}
                  onChange={setSurfaceKey}
                  description="Which background the contrast floor is measured against."
                />
              }
            />

            <AnchorList anchors={anchors} onChange={setAnchors} onPreview={previewAnchors} onCancel={history.cancelPreview} pickFrom="the panel below" />
          </PropertyPanel>
        </aside>

        <main className={styles.preview}>
          <PresetBar
            state={committed}
            saved={saved}
            onSavedChange={setSaved}
            onLoad={(next, name) => update(next, `preset:${name}`, `load ${name}`)}
          />
          {unkept && <p role="status">This palette is not being kept in the browser, which refused to store it: a reload loses it.</p>}
          {report && (
            <p className={styles.infeasible} role="status">
              <strong>{report.heading}</strong> {report.details.join('; ')}
            </p>
          )}
          <PalettePreview palette={palette} constraints={constraints} />
        </main>
      </div>
      <SwatchPanel anchors={anchors} onChange={setAnchors} count={c.count} />
      </div>
      </div>
    </Lab>
  );
}

