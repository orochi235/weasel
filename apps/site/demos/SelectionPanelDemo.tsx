import {
  defaultNodeProperties, defaultNodeRouting, pathNode, SceneCanvas, shapeGeneratorPath, useScene, type StarGenerator,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { pick } from '@weasel-js/editing/presets';
import { ellipsePath, rectPath, type Path } from '@weasel-js/geom';
import { solid, solidStroke, type Stroke } from '@weasel-js/paint';
import { InlineMarkdown } from '@weasel-js/ui/components/InlineMarkdown';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import { DemoStage } from './DemoStage';

/** `kind` routes the node to its properties. */
const shape = (kind: string, path: Path, color: string, extra: { stroke?: Stroke; generator?: StarGenerator } = {}) =>
  pathNode(kind, path, { kind, fill: { paint: solid(color) }, ...extra });

// The star keeps the numbers its path was made from, so the panel can edit them and make the path again.
const STAR: StarGenerator = { kind: 'star', points: 5, innerRadiusRatio: 0.5, rotation: -Math.PI / 2 };
const SHAPES = [
  shape('rect', rectPath(60, 50, 120, 80), '#7fb069'),
  shape('ellipse', ellipsePath({ x: 250, y: 60, width: 90, height: 90 }), '#d98f6f', { stroke: solidStroke('#5a3d2b', 2) }),
  shape('star', shapeGeneratorPath(STAR, { x: 190, y: 225 }, 65), '#6f9fd9', { generator: STAR }),
];

export function SelectionPanelDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: SHAPES });
  const selection = useSelection({ scene, mode: 'multiple', initial: ['star'] });

  return (
    <div className="ckd-row">
      <DemoStage width={460} height={320}>
        <SceneCanvas
          features={[pick]}
          className="ckd-canvas"
          scene={scene}
          selection={selection}
          routing={defaultNodeRouting}
        />
      </DemoStage>
      <SelectionPanel
        scene={scene}
        selection={selection}
        properties={defaultNodeProperties}
        routing={defaultNodeRouting}
        emptyState={<em><InlineMarkdown text="Click a shape (<kbd>Mod</kbd>-click for multi)" /></em>}
        className="ckd-panel ckd-panel-plain"
      />
    </div>
  );
}
