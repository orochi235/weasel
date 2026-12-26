import { useState, type CSSProperties } from 'react';
import {
  WeaselProvider, Yoke, placedPagesOf, useYoke, type SceneCanvasApi, type View,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { usePaperLayer } from '@weasel-js/editor';
import { ThemeProvider } from '@weasel-js/theme/react';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { createFirstScene } from '../36-large/document';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../31-themes/theme';
import { STOAT_TOOLS } from '../32-editor/tools';
import { useMinimap } from './minimap';
import { Pane } from './Pane';
import { useSplit } from './split';
import { useSeamWidth } from '../05-tree/sideFit';
import './Views.css';

// --8<-- [start:view-starts]
/** Where each view opens: the left at 100% on the first page, the right at 150% on the group. */
export const LEFT_START: View = { x: -20, y: -20, scale: { x: 1, y: 1 } };
export const RIGHT_START: View = { x: 200, y: 20, scale: { x: 1.5, y: 1.5 } };
/** The left view's width before the seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const SPLIT = { value: 400, min: 200, max: 600 };
/** The paper's color. It is the document's, as a box's fill is, so no theme changes it. */
const PAPER = '#ffffff';

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Views() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="views">
      <WeaselProvider icons={ICONS}><ViewsEditor /></WeaselProvider>
    </ThemeProvider>
  );
}
// --8<-- [end:view-starts]

// --8<-- [start:views-editor]
function ViewsEditor() {
  // Stoat's first document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  // The scene's own selection, which both views draw and write, and which undo restores.
  const selection = useSelection({ scene, mode: 'multiple' });
  // Both views join one yoke, so they have one active tool between them.
  const yoke = useYoke();
  // The right canvas's handle, kept for the left one's minimap, which reads and moves its camera through it.
  const [right, setRight] = useState<SceneCanvasApi | null>(null);
  // Where the seam was last dragged. The row shows it as near to there as leaves both views room.
  const { width: dragged, edits: seamEdits } = useSeamWidth(SPLIT.value);
  const { row, width, seam } = useSplit(SPLIT, dragged);
  // Read once: nothing in the example adds, removes, or moves a page.
  const [pages] = useState(() => placedPagesOf(scene));
  const paper = usePaperLayer(pages, PAPER);
  const minimap = useMinimap(pages, right);
  const shared = { scene, selection, paper, yoke };
  return (
    <>
      {/* The palette reaches the yoke, and so the tool of whichever view was used last. */}
      <Yoke value={yoke}><ToolPalette include={STOAT_TOOLS} orientation="horizontal" /></Yoke>
      <div ref={row} className="views-split" style={{ '--views-split': `${width}px` } as CSSProperties}>
        <Pane name="Left" side="left" {...shared} defaultView={LEFT_START} ambient={minimap} claimKeys />
        <ResizeHandle {...seam} {...seamEdits} aria-label="Resize views" />
        <Pane name="Right" side="right" {...shared} defaultView={RIGHT_START} canvasRef={setRight} />
      </div>
    </>
  );
}
// --8<-- [end:views-editor]
