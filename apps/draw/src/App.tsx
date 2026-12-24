/**
 * WeaselDraw's editor: one `<SceneCanvas features={DRAW_FEATURES}>` (`drawFeatures.ts`) with every built-in tool over a
 * `useScene` document, saved to the session (IndexedDB, or localStorage without it) 300 ms after each change.
 */
import { useScene } from '@weasel-js/core';
import { createRecentColorsStore, RecentColorsProvider } from '@weasel-js/ui/components/RecentColors';
import { type ReactElement, useState } from 'react';
import './app.css';
import { DRAW_LAYERS, DRAW_REGISTRY, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { Editor } from './Editor';
import { useModality } from './modality/useModality';
import { loadInitial, loadInitialDoc } from './sceneLoading';
import { drawToolOptionValues } from './toolOptions';
import { useSessionPersistence } from './useSessionPersistence';
import { ActivePaintsProvider, useSelection } from '@weasel-js/editing';
import { INITIAL_FILL, INITIAL_STROKE } from './newShapePaint';

const RECENT_COLORS_KEY = 'weaseldraw:recent-colors';


export function App(): ReactElement {
  const [initialScene] = useState(loadInitial);
  const [initialDoc] = useState(loadInitialDoc);
  const scene = useScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({
    systemLayers: DRAW_LAYERS,
    registry: DRAW_REGISTRY,
    initial: initialScene,
    doc: initialDoc,
  });
  const selection = useSelection({ mode: 'multiple', scene });
  const modality = useModality(scene);
  const autosave = useSessionPersistence(scene);

  const [recentColors] = useState(() => createRecentColorsStore({ key: RECENT_COLORS_KEY }));

  return (
    <RecentColorsProvider store={recentColors}>
      <ActivePaintsProvider values={drawToolOptionValues()} initialFill={INITIAL_FILL} initialStroke={INITIAL_STROKE}>
        <Editor scene={scene} selection={selection} modality={modality} holdSave={autosave.hold} />
      </ActivePaintsProvider>
    </RecentColorsProvider>
  );
}

export default App;
