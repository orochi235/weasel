import {
  SceneCanvas, type RenderLayer, type Scene, type SceneCanvasApi, type SurfaceContribution,
} from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import type { Yoke } from '@weasel-js/routing/react';
import * as presets from '@weasel-js/editing/presets';
import type { StoatLayer, StoatData } from '../36-large/model';
import { stoatPreset } from '../36-large/preset';

/** A view's height in CSS pixels. Its width is its pane's. */
export const PANE_HEIGHT = 300;
/** What each view does: every kit behavior, and Stoat's own, with its painters, box tool, and labels. */
const FEATURES = [presets.draw, stoatPreset];

interface PaneProps {
  /** The view's name, which its header shows and its region is named by. */
  name: string;
  /** Which side of the seam it is on, for the class that sizes it and colors its header. */
  side: 'left' | 'right';
  scene: Scene<StoatData, StoatLayer>;
  selection: SelectionApi;
  paper: RenderLayer<unknown>;
  /** Where the view opens. The canvas holds its camera from then on. */
  defaultView: View;
  yoke: Yoke;
  canvasRef?: (canvas: SceneCanvasApi | null) => void;
  /** What the view carries besides its presets: the minimap, on the left one. */
  ambient?: readonly SurfaceContribution[];
  /** Whether this view takes the keys on mount. */
  claimKeys?: boolean;
}

// --8<-- [start:pane]
/** One editable view of the document: a canvas of its own, under a header naming it. */
export function Pane(props: PaneProps) {
  const { name, side, scene, selection, paper, defaultView, yoke, canvasRef, ambient, claimKeys } = props;
  return (
    <section className={`views-pane views-pane--${side}`} aria-label={`${name} view`}>
      <header className="views-name">{name}</header>
      {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
      <div className="views-stage">
        {/* No width: the canvas fills its pane, and measures it again when the seam moves. */}
        <SceneCanvas
          ref={canvasRef}
          className="views-workspace"
          height={PANE_HEIGHT}
          scene={scene}
          selection={selection}
          features={FEATURES}
          ambient={ambient}
          layers={{ page: { layer: paper, before: 'scene' } }}
          defaultView={defaultView}
          yoke={yoke}
          claimKeys={claimKeys}
        />
      </div>
    </section>
  );
}
// --8<-- [end:pane]
