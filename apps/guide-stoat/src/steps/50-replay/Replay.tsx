import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  HOME_VIEW, SceneCanvas, WeaselProvider, useAction,
  type DebugFlags, type FeaturePreset, type SceneCanvasApi,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { StatRow } from '@weasel-js/ui/components/StatRow';
import { useSplit } from '../37-views/split';
import { ActionButton } from '../47-diagram/ActionButton';
import { AvoidRouting } from '../47-diagram/diagram';
import { createFirstScene } from '../47-diagram/document';
import { HistoryPanel } from '../47-diagram/HistoryPanel';
import { ICONS } from '../47-diagram/icons';
import { stoatPreset } from '../47-diagram/preset';
import { stoatTheme } from '../47-diagram/theme';
import type { StoatScene } from './baseline';
import { createRecorder, recordingActions } from './recording';
import './Replay.css';

/** The canvas's height in CSS pixels. Its width is what the history leaves it. */
const CANVAS_HEIGHT = 300;
/** The history's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const HISTORY = { value: 220, min: 180, max: 320 };
/** What the canvas runs: every behavior the kit ships, and Stoat's own preset, as step 47's canvases do. */
const FEATURES: readonly FeaturePreset[] = [presets.draw, stoatPreset];
// --8<-- [start:debug-overlay]
/** What the debug overlay draws while its switch is on: each region a press tested, and each node's bounds. */
const OVERLAY: DebugFlags = { hitboxes: true, bounds: true };
// --8<-- [end:debug-overlay]

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Replay() {
  // Stoat's first document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="replay">
      <WeaselProvider icons={ICONS}><ReplayApp scene={scene} /></WeaselProvider>
    </ThemeProvider>
  );
}

interface ReplayAppProps {
  scene: StoatScene;
  /** Hears the canvas's handle as it mounts and unmounts. For the test, which replays recordings of its own. */
  onCanvas?: (canvas: SceneCanvasApi | null) => void;
}

/** The canvas, the bar that records and replays its input, the history, and the readout. Exported for the test. */
// --8<-- [start:replay-app]
export function ReplayApp({ scene, onCanvas }: ReplayAppProps) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const selection = useSelection({ scene, mode: 'multiple' });
  // The canvas's handle, read when Record or Replay is pressed, after it has mounted.
  const canvas = useRef<SceneCanvasApi | null>(null);
  const attach = useCallback((api: SceneCanvasApi | null) => {
    canvas.current = api;
    onCanvas?.(api);
  }, [onCanvas]);
  const [recorder] = useState(() => createRecorder(scene, () => canvas.current));
  useEffect(() => () => recorder.dispose(), [recorder]);
  const { phase, events, replayed } = useSyncExternalStore(recorder.subscribe, recorder.state, recorder.state);
  // Off, a replay keeps the recorded pace; on, it dispatches one event a frame.
  const [frames, setFrames] = useState(false);
  const actions = useMemo(() => recordingActions(recorder, frames ? 'flush' : 'realtime'), [recorder, frames]);
  useAction(actions.record);
  useAction(actions.replay);
  const [overlay, setOverlay] = useState(false);
  const [dragged, setDragged] = useState(HISTORY.value);
  const { row, width, seam } = useSplit(HISTORY, dragged);
  return (
    <>
      <Bar label="Replay">
        <ActionButton id="stoat.record" {...(phase === 'recording' ? { label: 'Stop' } : {})} />
        <ActionButton id="stoat.replay" {...(phase === 'playing' ? { label: 'Stop replay' } : {})} />
        <Checkbox isSelected={frames} onChange={setFrames}>A frame per event</Checkbox>
        <Checkbox isSelected={overlay} onChange={setOverlay}>Debug overlay</Checkbox>
      </Bar>
      <div ref={row} className="replay-body" style={{ '--replay-history-width': `${width}px` } as CSSProperties}>
        {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
        <div className="replay-stage">
          <SceneCanvas
            ref={attach}
            className="replay-workspace"
            height={CANVAS_HEIGHT}
            scene={scene}
            selection={selection}
            features={FEATURES}
            defaultView={HOME_VIEW}
            debug={overlay ? OVERLAY : false}
            claimKeys
          >
            {/* Connectors routed around the boxes, as step 47's main canvas routes them. */}
            <AvoidRouting scene={scene} />
          </SceneCanvas>
        </div>
        <ResizeHandle {...seam} invert onInput={setDragged} onChange={setDragged} aria-label="Resize history" />
        <SidebarPanel className="replay-history" title="History">
          <HistoryPanel scene={scene} />
        </SidebarPanel>
      </div>
      {/* Last: Replayed changes on every event of a replay. */}
      <StatRow
        className="replay-readout"
        aria-label="Readout"
        stats={[
          { label: 'Events', value: events },
          { label: 'Replayed', value: replayed },
        ]}
      />
    </>
  );
}
// --8<-- [end:replay-app]
