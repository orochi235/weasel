import { createEditingSession, type Scene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { StoatLayer, StoatData } from '../36-large/model';
import { createFirstScene } from '../36-large/document';

export type StoatScene = Scene<StoatData, StoatLayer>;

/** The example's panes: two on the first document, and one on the second. */
export type PaneId = 'left' | 'right' | 'second';
export const PANES: readonly PaneId[] = ['left', 'right', 'second'];

/** What each pane edits through: the scene, which is its own default session, or a session opened over one. */
export type PaneSessions = Readonly<Record<PaneId, StoatScene>>;

/** Where each pane's view opens on a first visit: the left and the second at 100%, the right at 60% on the whole
 *  first page. */
export const START_VIEWS: Readonly<Record<PaneId, View>> = {
  left: { x: -20, y: -20, scale: { x: 1, y: 1 } },
  right: { x: -20, y: -20, scale: { x: 0.6, y: 0.6 } },
  second: { x: -20, y: -20, scale: { x: 1, y: 1 } },
};

/** Two documents, and the scene or session each pane is handed. */
export interface Documents {
  first: StoatScene;
  second: StoatScene;
  sessions: PaneSessions;
}

// --8<-- [start:open-documents]
/** Two copies of Stoat's first document, each a scene with its own history. The left pane is handed the first scene,
 *  and the right a session opened over it: one document, two selections. The second document's one pane is handed
 *  its scene. */
export function openDocuments(): Documents {
  const first = createFirstScene();
  const second = createFirstScene();
  return { first, second, sessions: { left: first, right: createEditingSession(first), second } };
}
// --8<-- [end:open-documents]
