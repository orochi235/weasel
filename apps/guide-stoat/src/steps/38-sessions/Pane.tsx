import { useState } from 'react';
import { SceneCanvas, placedPagesOf } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { usePaperLayer } from '@weasel-js/editor';
import { stoatPreset } from '../36-large/preset';
import type { StoatScene, PaneId } from './documents';

/** A pane's canvas height in CSS pixels. Its width is its pane's. */
export const PANE_HEIGHT = 260;
/** What each pane does: every kit behavior, and Stoat's own, with its painters, box tool, and labels. */
const FEATURES = [presets.draw, stoatPreset];
/** The paper's color. It is the document's, as a box's fill is, so no theme changes it. */
const PAPER = '#ffffff';

interface PaneProps {
  /** The pane's name, which its header shows and its region and readout are named by. */
  name: string;
  /** Which pane it is, for the class that sizes it. */
  id: PaneId;
  /** The scene or session the canvas edits through. */
  session: StoatScene;
  /** The view, which the app holds so it outlives the canvas. */
  view: View;
  onViewChange: (view: View) => void;
  /** Whether this pane takes the keys on mount. */
  claimKeys?: boolean;
}

// --8<-- [start:pane]
/** One canvas over one session, with a line under it saying what that session has selected. */
export function Pane({ name, id, session, view, onViewChange, claimKeys }: PaneProps) {
  // Kept on the session: the scene's own selection for a pane handed the scene, the session's for one handed a
  // session. The pane re-renders when it changes.
  const selection = useSelection({ scene: session, mode: 'multiple' });
  // Read once: nothing in the example adds, removes, or moves a page.
  const [pages] = useState(() => placedPagesOf(session));
  const paper = usePaperLayer(pages, PAPER);
  const ids = selection.current;
  return (
    <section className={`sessions-pane sessions-pane--${id}`} aria-label={`${name} view`}>
      <header className="sessions-name">{name}</header>
      {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
      <div className="sessions-stage">
        <SceneCanvas
          className="sessions-workspace"
          height={PANE_HEIGHT}
          scene={session}
          selection={selection}
          features={FEATURES}
          layers={{ page: { layer: paper, before: 'scene' } }}
          view={view}
          onViewChange={onViewChange}
          claimKeys={claimKeys}
        />
      </div>
      <output className="sessions-selected" aria-label={`${name} selection`}>
        Selected: {ids.length === 0 ? 'nothing' : ids.join(', ')}
      </output>
    </section>
  );
}
// --8<-- [end:pane]
