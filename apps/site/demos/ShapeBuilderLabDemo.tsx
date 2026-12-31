import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { ellipsePath } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { useShapeBuilderTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  mode: f.enum('merge', [
    { value: 'merge', label: 'Merge' },
    { value: 'delete', label: 'Delete' },
  ]).toggle().label('A plain drag'),
});

const FEATURES = [draw, pathTools.paths];

const circle = (id: string, x: number, y: number, color: string) =>
  pathNode(id, ellipsePath({ x, y, width: 180, height: 180 }), { fill: { paint: solid(color) } });

const createLabScene = () => labScene([
  circle('left', 110, 80, '#7fb069'),
  circle('right', 210, 80, '#d4a574'),
  circle('bottom', 160, 165, '#a48bd4'),
], ['left', 'right', 'bottom']);

function ShapeBuilderTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const shapeBuilder = useShapeBuilderTool({ mode: ctx.config.mode });
  return (
    <TrialSceneCanvas features={FEATURES} tools={{ shapeBuilder }} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} />
  );
}

export const ShapeBuilderLabDemo = pathLab({
  title: 'Shape builder',
  config,
  tools: [{ id: 'shapeBuilder', label: 'Shape Builder', icon: icon('core:union') }],
  initial: 'shapeBuilder',
  Trial: ShapeBuilderTrial,
});
