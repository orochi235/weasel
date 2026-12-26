import { useState } from 'react';
import { HOME_VIEW, SceneCanvas, WeaselProvider, useEditingSession, type FeaturePreset } from '@weasel-js/core';
import * as presets from '@weasel-js/core/presets';
import { keyLegendsFromMods } from '@weasel-js/gestures';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { VIEWER_ICONS } from './icons';
import { stoatTheme } from '../47-diagram/theme';
import { stoatRuntime } from '../48-feature/runtime';
import { openSavedDocument, type ViewerScene } from './document';
import './Viewer.css';

// --8<-- [start:canvas-height]
/** The canvas's height in CSS pixels. Its width is the example's. */
const CANVAS_HEIGHT = 300;
/** What the canvas runs: core's panning and zooming, and the runtime half of Stoat's feature. Nothing that edits. */
const FEATURES: readonly FeaturePreset[] = [presets.view, stoatRuntime];
// --8<-- [end:canvas-height]

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Viewer() {
  // The saved document, opened afresh on each visit: the viewer keeps nothing.
  const [scene] = useState(openSavedDocument);
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="viewer">
      <WeaselProvider icons={VIEWER_ICONS}><ViewerApp scene={scene} /></WeaselProvider>
    </ThemeProvider>
  );
}

interface ViewerAppProps {
  scene: ViewerScene;
}

// --8<-- [start:viewer-app]
/** The note naming the viewer, the tools its canvas mounts, and the canvas. Exported for the test. */
export function ViewerApp({ scene }: ViewerAppProps) {
  // The canvas's own session over the document, which refuses every edit, undo and redo included.
  const session = useEditingSession(scene, { readOnly: true });
  // Cmd on a Mac, Ctrl elsewhere: the key the wheel's zoom answers to.
  const mod = keyLegendsFromMods([{ name: 'mod' }], { legend: 'text' })[0].label;
  return (
    <>
      <div className="viewer-head">
        {/* Every tool the canvas mounts: `presets.view` brings the hand, and nothing else brings any. */}
        <ToolPalette orientation="horizontal" />
        <Bar label="Viewer">
          <Bar.Readout muted>Read-only Stoat viewer: drag or scroll to pan, {mod}+scroll to zoom</Bar.Readout>
        </Bar>
      </div>
      <div className="viewer-stage">
        {/* The hand is the tool the canvas starts on, so a drag anywhere pans. */}
        <SceneCanvas
          className="viewer-workspace"
          height={CANVAS_HEIGHT}
          scene={session}
          features={FEATURES}
          defaultView={HOME_VIEW}
          defaultActiveTool="hand"
        />
      </div>
    </>
  );
}
// --8<-- [end:viewer-app]
