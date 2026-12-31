import { pathNode, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import * as groups from '@weasel-js/editing/groups';
import { pathfinder, pick } from '@weasel-js/editing/presets';
import { circlePath, polygonFromPoints, type PolygonPath } from '@weasel-js/geom';
import { pathDivide, pathExclude, pathIntersect, pathSubtract, pathUnion } from '@weasel-js/geom/booleans';
import { solid } from '@weasel-js/paint';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { Button } from '@weasel-js/ui/components/Button';
import { Sequence, valuesSweep } from '@weasel-js/ui/components/Sequence';
import { DemoStage, DemoStageGroup } from './DemoStage';

const W = 240;
const H = 200;

const RECT = polygonFromPoints([{ x: 40, y: 50 }, { x: 140, y: 50 }, { x: 140, y: 140 }, { x: 40, y: 140 }]);
const CIRCLE = circlePath(120, 115, 55);
const PIECE_COLORS = ['#7fb069', '#d4a574', '#a48bd4', '#7ab8d4', '#d47a7a'];

const leaf = (id: string, path: PolygonPath, color: string) => pathNode(id, path, { fill: { paint: solid(color) } });
const result = (path: PolygonPath) => [leaf('result', path, '#a48bd4')];

const INPUTS = [leaf('rect', RECT, '#7fb069'), leaf('circle', CIRCLE, '#d4a574')];
const INPUT_IDS = INPUTS.map((n) => n.id);

/** Each op applied to the same two inputs, one static canvas apiece. */
const RESULTS = [
  { label: 'Inputs', nodes: INPUTS },
  { label: 'Union', nodes: result(pathUnion(RECT, CIRCLE)) },
  { label: 'Intersect', nodes: result(pathIntersect(RECT, CIRCLE)) },
  { label: 'Subtract', nodes: result(pathSubtract(RECT, CIRCLE)) },
  { label: 'Exclude', nodes: result(pathExclude(RECT, CIRCLE)) },
  { label: 'Divide', nodes: pathDivide(RECT, CIRCLE).map((path, i) => leaf(`piece${i}`, path, PIECE_COLORS[i % PIECE_COLORS.length])) },
];

function StaticPanel({ nodes }: { nodes: typeof INPUTS }) {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: nodes });
  return (
    <DemoStage width={W} height={H}>
      <SceneCanvas className="ckd-canvas" scene={scene} />
    </DemoStage>
  );
}

function InteractivePanel() {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: INPUTS });
  const selection = useSelection({ scene, mode: 'multiple', initial: INPUT_IDS });

  const reset = () => {
    scene.batch('Reset', () => {
      scene.removeMany([...scene.roots]);
      for (const node of INPUTS) scene.add(node);
    });
    selection.set(INPUT_IDS);
  };

  return (
    <div className="ckd-boolops-panel">
      <h3 className="ckd-boolops-label">Interactive</h3>
      <div className="ckd-boolops-toolbar">
        <ActionBar group={groups.pathfinder} />
        <Button className="ckd-boolops-reset" onClick={reset}>Reset</Button>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas"
          features={[pick, pathfinder]}
          scene={scene}
          selection={selection}
          layers={{ selectionOverlay: { outline: { follow: 'shape' } } }}
        />
      </DemoStage>
    </div>
  );
}

export function BooleanOpsDemo() {
  return (
    <DemoStageGroup>
      <div className="ckd-demo">
        {/* Isolated so the bar reaches this canvas rather than one of the static ones. */}
        <WeaselProvider isolate>
          <InteractivePanel />
        </WeaselProvider>
        <Sequence aria-label="Each op on the inputs" sweep={valuesSweep(RESULTS, (r) => r.label)}>
          {(r) => <StaticPanel nodes={r.nodes} />}
        </Sequence>
      </div>
    </DemoStageGroup>
  );
}
