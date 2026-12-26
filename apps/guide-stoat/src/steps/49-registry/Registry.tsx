import { useMemo, useState, type CSSProperties } from 'react';
import { HOME_VIEW, SceneCanvas, WeaselProvider, useAction, useDepSource, type FeaturePreset } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { useSplit } from '../37-views/split';
import { ActionButton } from '../31-themes/ActionButton';
import { AvoidRouting } from '../47-diagram/diagram';
import { createFirstScene } from '../47-diagram/document';
import { ICONS } from '../36-large/icons';
import { paintAction } from '../47-diagram/paint';
import { stoatPreset } from '../47-diagram/preset';
import { stoatTheme } from '../47-diagram/theme';
import { STOAT_TOOLS } from '../32-editor/tools';
import { LOCKED_PAINT } from './lock';
import { RegistryPanel } from './RegistryPanel';
import './Registry.css';

/** The canvas's height in CSS pixels. Its width is what the inspector leaves it. */
const CANVAS_HEIGHT = 300;
/** The inspector's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const PANEL = { value: 300, min: 220, max: 420 };
/** What the canvas runs: every behavior the kit ships, and Stoat's own preset, as step 47's canvas does. */
const FEATURES: readonly FeaturePreset[] = [presets.draw, stoatPreset];
/** The color Stoat's Paint fills with. The example has no control for it. */
const PAINT = '#ffeda0';

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Registry() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="registry">
      <WeaselProvider icons={ICONS}><RegistryApp /></WeaselProvider>
    </ThemeProvider>
  );
}

/** Registers a second Paint for as long as it is mounted, over Stoat's. */
function PaintLock() {
  useAction(LOCKED_PAINT);
  return null;
}

/** Stoat's first document on a canvas running Stoat's preset, its Paint registered at the root, and the inspector
 *  beside it. Two switches register and release things while it runs. Exported for the test, which mounts it under a
 *  provider of its own. */
// --8<-- [start:registry-app]
export function RegistryApp() {
  // Stoat's opening document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  const selection = useSelection({ scene, mode: 'multiple' });
  // Stoat's own action at the root, and the color it reads by name.
  useAction(paintAction);
  useDepSource('stoat.color', () => PAINT);
  // The hand tool, which the kit's view preset offers: `false` leaves it off the canvas, and `true` mounts it again.
  const [hand, setHand] = useState(true);
  const tools = useMemo(() => ({ hand }), [hand]);
  const [locked, setLocked] = useState(false);
  const [dragged, setDragged] = useState(PANEL.value);
  const { row, width, seam } = useSplit(PANEL, dragged);
  return (
    <>
      <div className="registry-head">
        {/* The kit's palette, reading the tools the canvas publishes, as the inspector does. */}
        <ToolPalette include={STOAT_TOOLS} orientation="horizontal" />
        <Bar label="Registrations">
          <Checkbox isSelected={hand} onChange={setHand}>Hand tool</Checkbox>
          <Checkbox isSelected={locked} onChange={setLocked}>Lock Paint</Checkbox>
          {/* Stoat's button for an action, found by id: whichever registrant is live answers it. */}
          <ActionButton id="stoat.paint" />
        </Bar>
      </div>
      {locked && <PaintLock />}
      <div ref={row} className="registry-body" style={{ '--registry-side-width': `${width}px` } as CSSProperties}>
        <div className="registry-stage">
          {/* The example's only canvas, so it takes the keys on mount. Its stage is positioned, for the text editor's
              overlay. */}
          <SceneCanvas
            className="registry-workspace"
            height={CANVAS_HEIGHT}
            scene={scene}
            selection={selection}
            features={FEATURES}
            tools={tools}
            defaultView={HOME_VIEW}
            claimKeys
          >
            {/* Connectors routed around the boxes, as step 47's main canvas routes them. */}
            <AvoidRouting scene={scene} />
          </SceneCanvas>
        </div>
        <ResizeHandle {...seam} invert onInput={setDragged} onChange={setDragged} aria-label="Resize registry" />
        <div className="registry-side">
          <RegistryPanel />
        </div>
      </div>
      {/* Draws the context menus Stoat's preset declares, which the provider's menu host opens on a right-click. A
          row naming an action nothing here registers, such as Add Box, is left out. */}
      <ContextMenuHost />
    </>
  );
}
// --8<-- [end:registry-app]
