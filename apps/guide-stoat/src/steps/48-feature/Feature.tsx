import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  HOME_VIEW, SceneCanvas, VIEW_TOOLS, WeaselProvider, toolSet, useEditingSession, type FeaturePreset,
} from '@weasel-js/core';
import { SELECT_TOOLS, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { useScopedTools } from '@weasel-js/routing/react';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Disabled } from '@weasel-js/ui/components/Disabled';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { useSplit } from '../37-views/split';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../47-diagram/theme';
import { BOX_TOOLS, stoatFeature } from './authoring';
import { createFeatureScene } from './document';
import { stoatRuntime } from './runtime';
import './Feature.css';

/** The canvas's height in CSS pixels. Its width is what the history leaves it. */
const CANVAS_HEIGHT = 300;
/** The history's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const HISTORY = { value: 220, min: 180, max: 320 };

// --8<-- [start:composer-and-player]
/** A composer's canvas: every behavior the kit ships, and Stoat's feature, which brings its runtime half along. */
const COMPOSER: readonly FeaturePreset[] = [presets.draw, stoatFeature];
/** A player's canvas: panning and zooming, and the runtime half alone. */
const PLAYER: readonly FeaturePreset[] = [presets.view, stoatRuntime];
/** The palette: the kit's select set, the feature's own, and the hand. It shows only what the canvas mounts, so the
 *  player's palette is the hand alone. */
const PALETTE = toolSet<string>('feature', [SELECT_TOOLS, BOX_TOOLS, VIEW_TOOLS]);
// --8<-- [end:composer-and-player]

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Feature() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="feature">
      <WeaselProvider icons={ICONS}><FeatureApp /></WeaselProvider>
    </ThemeProvider>
  );
}

function FeatureApp() {
  // A small document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFeatureScene);
  // Off, the canvas runs what a player would, so the boxes still draw and nothing edits them.
  const [editing, setEditing] = useState(true);
  // What the canvas and the history edit through. Read-only, it refuses every edit, undo and redo included.
  const session = useEditingSession(scene, { readOnly: !editing });
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion);
  const selection = useSelection({ scene: session, mode: 'multiple' });
  const [dragged, setDragged] = useState(HISTORY.value);
  const { row, width, seam } = useSplit(HISTORY, dragged);
  useToolFor(editing);
  // --8<-- [start:tool-palette]
  return (
    <>
      <div className="feature-head">
        {/* The kit's palette: a button for each tool in the set that the canvas mounts. */}
        <ToolPalette include={PALETTE} orientation="horizontal" />
        <Bar label="Feature">
          <Checkbox isSelected={editing} onChange={setEditing}>Editing</Checkbox>
        </Bar>
      </div>
      <div ref={row} className="feature-body" style={{ '--feature-history-width': `${width}px` } as CSSProperties}>
        <div className="feature-stage">
          {/* The example's only canvas, so it takes the keys on mount: R is the box tool. */}
          <SceneCanvas
            className="feature-workspace"
            height={CANVAS_HEIGHT}
            scene={session}
            selection={selection}
            features={editing ? COMPOSER : PLAYER}
            defaultView={HOME_VIEW}
            claimKeys
          />
        </div>
        <ResizeHandle {...seam} invert onInput={setDragged} onChange={setDragged} aria-label="Resize history" />
        <SidebarPanel className="feature-history" title="History">
          <Disabled when={!editing} reason="Editing is off">
            <HistoryPanel scene={session} />
          </Disabled>
        </SidebarPanel>
      </div>
    </>
  );
  // --8<-- [end:tool-palette]
}

/** Makes Select active when Editing turns on and the hand when it turns off: the player mounts no Select, and a
 *  canvas's starting tool is chosen only as it mounts. The switch waits for the canvas to publish tools holding the
 *  one it wants. */
function useToolFor(editing: boolean) {
  const tools = useScopedTools();
  const settled = useRef(editing);
  useEffect(() => {
    const want = editing ? 'select' : 'hand';
    if (settled.current === editing || !tools?.has(want)) return;
    settled.current = editing;
    tools.setActive(want);
  }, [editing, tools]);
}
