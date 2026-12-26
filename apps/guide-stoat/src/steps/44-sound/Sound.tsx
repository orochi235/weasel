import { useMemo, useState, type CSSProperties } from 'react';
import {
  SceneCanvas, WeaselProvider, fitViewToBounds, isPageStructure, placedPagesOf, type FeaturePreset, type PlacedPage,
  type View,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { usePaperLayer } from '@weasel-js/editor';
import { createSpacingHintsPreset } from '@weasel-js/guides';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { Slider } from '@weasel-js/ui/components/Slider';
import { useSplit } from '../37-views/split';
import { PAPER, createFirstScene } from '../40-export/document';
import { ICONS } from '../36-large/icons';
import { stoatPreset } from '../40-export/preset';
import { stoatTheme } from '../31-themes/theme';
import { BookingLog } from './BookingLog';
import { useBookings } from './bookings';
import { SoundContext, statusOf, useSoundEngine } from './engine';
import { PatternLab } from './PatternLab';
import { SnapClick } from './SnapClick';
import './Sound.css';

/** Where the view opens: the first page whole, at 70%, where the canvas is wide enough for that. */
export const START_VIEW: View = { x: -20, y: -10, scale: { x: 0.7, y: 0.7 } };

/** The view that opens on `page` whole in a canvas of this size: `START_VIEW` where the page and the margin it leaves
 *  fit at 70%, and zoomed out to fit them where the canvas is narrower. A canvas not measured yet, at 0, keeps
 *  `START_VIEW`. */
export function startView(page: PlacedPage, width: number, height: number): View {
  if (width === 0) return START_VIEW;
  const left = page.x - START_VIEW.x;
  const top = page.y - START_VIEW.y;
  const bounds = { x: START_VIEW.x, y: START_VIEW.y, width: page.width + 2 * left, height: page.height + top };
  const fit = fitViewToBounds(bounds, { width, height }, START_VIEW, { padding: 0, maxScale: START_VIEW.scale.x });
  return fit && fit.scale.x < START_VIEW.scale.x ? fit : START_VIEW;
}
/** The canvas's height before its seam is dragged, and how far the seam may go, in CSS pixels. */
const CANVAS = { value: 220, min: 160, max: 320 };
/** The log's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const LOG = { value: 260, min: 200, max: 360 };
/** The volume sound opens at and the slider's range, in percent of each bus's full gain. Low, since a reader may be
 *  wearing headphones. */
const VOLUME = { start: 25, min: 0, max: 100 };

// --8<-- [start:alignment]
/** Lines through the other boxes', lanes', and groups' edges and centers, and the gaps between them. */
const ALIGNMENT = createSpacingHintsPreset({
  align: true,
  filter: (node) => {
    const role = (node.data as { role?: string } | undefined)?.role;
    return role === 'box' || role === 'lane' || (node.kind === 'group' && !isPageStructure(node));
  },
});
const FEATURES: FeaturePreset[] = [presets.draw, stoatPreset, ALIGNMENT];
const SNAP_ON = { enabled: true };
const SNAP_OFF = { enabled: false };
// --8<-- [end:alignment]

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Sound() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="sound">
      <WeaselProvider icons={ICONS}><SoundApp /></WeaselProvider>
    </ThemeProvider>
  );
}

function SoundApp() {
  // Stoat's first document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  const selection = useSelection({ scene, mode: 'multiple' });
  // Read once: nothing in the example adds, removes, or moves a page.
  const [pages] = useState(() => placedPagesOf(scene));
  const paper = usePaperLayer(pages, PAPER);
  const [snapping, setSnapping] = useState(true);
  const [volume, setVolume] = useState(VOLUME.start);
  const sound = useSoundEngine(volume / 100);
  const log = useBookings();
  const running = sound.state === 'running';
  const tools = useMemo(
    () => ({ engine: sound.engine, life: sound.life, running, record: log.record }),
    [sound.engine, sound.life, running, log.record],
  );
  const [height, setHeight] = useState(CANVAS.value);
  const [dragged, setDragged] = useState(LOG.value);
  const { row, width, rest, seam } = useSplit(LOG, dragged, 'trailing');
  // Fitted once, when the canvas's pane is first measured, and never again: the reader may have moved the view since.
  const [view, setView] = useState(START_VIEW);
  const [fitted, setFitted] = useState(false);
  if (!fitted && rest > 0 && pages[0]) {
    setFitted(true);
    setView(startView(pages[0], rest, height));
  }
  const toggle = () => {
    log.clear();
    sound.toggle();
  };
  return (
    <SoundContext.Provider value={tools}>
      <Bar label="Sound" wrap>
        {/* Audio starts only from a press: the browser keeps a context made before one silent. */}
        <Button pressed={sound.engine !== null} onClick={toggle}>Sound</Button>
        <Field orientation="row" label="Volume">
          <Slider
            className="sound-volume"
            min={VOLUME.min} max={VOLUME.max} step={5}
            thumbs={[{ value: volume, valueText: `${volume} percent` }]}
            onInput={([thumb]) => setVolume(thumb.value)}
          />
        </Field>
        <Checkbox isSelected={snapping} onChange={setSnapping}>Snap</Checkbox>
        <Bar.Spacer />
        {/* Last: its words change as the engine starts and stops. */}
        <Bar.Readout muted>
          <output aria-label="Sound status">{statusOf(sound)}</output>
        </Bar.Readout>
      </Bar>
      <div ref={row} className="sound-top" style={{ '--sound-log-width': `${width}px`, '--sound-canvas-height': `${height}px` } as CSSProperties}>
        {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
        <section className="sound-stage" aria-label="Boxes">
          <SceneCanvas
            className="sound-workspace"
            height={height}
            scene={scene}
            selection={selection}
            features={FEATURES}
            layers={{ page: { layer: paper, before: 'scene' } }}
            view={view}
            onViewChange={setView}
            snap={snapping ? SNAP_ON : SNAP_OFF}
          >
            {/* A child of the canvas, so the canvas's deps are in its scope. */}
            <SnapClick engine={sound.engine} record={log.record} />
          </SceneCanvas>
        </section>
        <ResizeHandle {...seam} onInput={setDragged} onChange={setDragged} aria-label="Resize log" />
        <SidebarPanel className="sound-panel" title="Booked">
          <BookingLog rows={log.rows} />
        </SidebarPanel>
      </div>
      <ResizeHandle
        orientation="horizontal" {...CANVAS} value={height} onInput={setHeight} onChange={setHeight}
        aria-label="Resize canvas"
      />
      <PatternLab />
    </SoundContext.Provider>
  );
}
