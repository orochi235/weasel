import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { CanvasView, SceneCanvas, useEditingSession, useScene, type Scene } from '@weasel-js/core';
import { move, pick, view } from '@weasel-js/editing/presets';
import { insetBox, makeRandomScene, pipView, PIP } from './CanvasViewDemo';
import { DemoStage, DemoStageGroup } from './DemoStage';
import styles from './EditingSessionsDemo.module.css';

type Item = ReturnType<typeof makeRandomScene>[number];
type DocScene = Scene<Item['data'], 'default', Item['pose']>;

/** What a session has selected. A session's `subscribe` hears its own selection and every document edit. */
function Selected({ session }: { session: DocScene }) {
  useSyncExternalStore(session.subscribe, session.getVersion);
  const ids = session.getSelection();
  return <span className={styles.readout}>selected: {ids.length === 0 ? 'nothing' : ids.join(', ')}</span>;
}

function SessionCanvas({ session, children }: { session: DocScene; children?: ReactNode }) {
  return (
    <div className={styles.column}>
      <DemoStage width={380} height={360}>
        <SceneCanvas features={[view, pick, move]} className="ckd-canvas" scene={session} selection={{ mode: 'multiple' }}>
          {children}
        </SceneCanvas>
      </DemoStage>
      <Selected session={session} />
    </div>
  );
}

export function EditingSessionsDemo() {
  const [initial] = useState(makeRandomScene);
  // The scene is the document and its own default session.
  const scene = useScene<Item['data'], 'default', Item['pose']>({ systemLayers: [{ id: 'default' }], initial });
  // A second session over the same document.
  const session = useEditingSession(scene);

  return (
    <DemoStageGroup>
      <div className={styles.pair}>
        <SessionCanvas session={scene}>
          {/* A view acts on its canvas's session, so it shares the left canvas's selection. */}
          <CanvasView
            id="pip"
            bounds={(_outer, dims) => insetBox(dims, PIP, PIP.margin, { bottom: true })}
            defaultView={pipView(initial)}
            background="rgba(0,0,0,0.4)"
          />
        </SessionCanvas>
        <SessionCanvas session={session} />
      </div>
    </DemoStageGroup>
  );
}
