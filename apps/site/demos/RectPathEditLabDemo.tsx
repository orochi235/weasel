import { useState, useSyncExternalStore } from 'react';
import {
  asNodeId, createScene, hasEditablePath, nodeShapesOf, type RectPose, type Scene,
} from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { rectPath } from '@weasel-js/geom';
import {
  defineInstrument, f, Lab, TrialSceneCanvas, useTrialScene, useTrialSceneReset,
  type RenderContext, type SceneTrialState,
} from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { createPathEditHost, usePenTool, type PathEditStore } from '@weasel-js/path-tools';
import { paths } from '@weasel-js/path-tools/presets';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { Button } from '@weasel-js/ui/components/Button';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import s from './RectPathEditLabDemo.module.css';

type Data = { path?: { kind: string }; fill?: unknown };
type State = SceneTrialState<Data, 'default', RectPose>;

const FIRST = asNodeId('rect-1');

const rect = (id: string, x: number, y: number, width: number, height: number, color: string, rotation?: number) => ({
  id: asNodeId(id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x, y, width, height, ...(rotation ? { rotation } : {}) },
  data: { path: rectPath(0, 0, width, height), fill: { paint: solid(color) } },
});

const createLabScene = () => {
  const scene = createScene<Data, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      rect('rect-1', 60, 60, 140, 90, '#7fb069'),
      rect('rect-2', 260, 80, 110, 110, '#d4a574', 0.35),
      rect('rect-3', 430, 50, 80, 160, '#a48bd4'),
    ],
  });
  scene.setSelection([FIRST]);
  return scene;
};

function Panel({ scene, host }: { scene: Scene<Data, 'default', RectPose>; host: PathEditStore }) {
  const selected = useSyncExternalStore(scene.subscribe, () => scene.getSelection());
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  const open = useSyncExternalStore(host.subscribe, () => host.editingId());
  const editing = open && selected.includes(asNodeId(open)) ? open : null;
  const target = selected.find((id) => hasEditablePath(scene.get(id), nodeShapesOf(scene)));
  // The buttons run what a double-click and Escape run. With no point, `enterPathEdit` opens the selection's path.
  const actions = useActionsRegistry();
  return (
    <div className={s.panel}>
      <div className={s.buttons}>
        <Button disabled={!target || target === editing} onClick={() => actions?.trigger('enterPathEdit')}>
          Edit path
        </Button>
        <Button disabled={!editing} onClick={() => actions?.trigger('leavePathEdit')}>
          Done
        </Button>
      </div>
      {selected.length === 0 && <p className={s.empty}>Nothing selected</p>}
      <dl className={s.readout} aria-label="Stored path">
        {selected.map((id) => (
          <div key={id} className={s.row}>
            <dt>{id}{id === editing ? ' (editing)' : ''}</dt>
            <dd>{scene.get(id)?.data.path?.kind ?? 'none'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function RectPathEditTrial({ ctx }: { ctx: RenderContext<State, unknown> }) {
  const pen = usePenTool();
  const scene = useTrialScene(ctx, createLabScene);
  // Held beside the trial so the panel can read which path is open.
  const [host] = useState(() => createPathEditHost({ id: FIRST }));
  useTrialSceneReset(scene, () => {
    host.setEditingId(FIRST);
    host.setSelectedAnchors(new Set());
  });
  return (
    <div className={s.trial}>
      <TrialSceneCanvas
        features={[draw, paths]}
        defaultTools={['rect']}
        tools={{ pen }}
        scene={scene}
        trial={ctx.trial}
        pathEdit={host}
      />
      <Panel scene={scene} host={host} />
    </div>
  );
}

const rectPathEditInstrument = defineInstrument<State, unknown>({
  name: 'Rectangle path edit',
  config: f.schema({}),
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
      { id: 'pen', label: 'Pen', icon: icon('core:pen') },
    ],
  },
  render: (ctx) => <RectPathEditTrial ctx={ctx} />,
});

export function RectPathEditLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Rectangle path edit" instruments={[rectPathEditInstrument]} />
    </div>
  );
}
