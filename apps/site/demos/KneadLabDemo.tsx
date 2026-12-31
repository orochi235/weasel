import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { ellipsePath } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { useKneadTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { useMemo } from 'react';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  radiusPx: f.number(40).range(5, 150).step(1).suffix('px').label('Brush radius'),
  strength: f.number(0.6).range(0.05, 1).step(0.05).label('Strength'),
});

const FEATURES = [draw, pathTools.paths, pathTools.knead];
const OUTLINE = solidStroke('#2b2f36', 2);

const createLabScene = () => labScene([
  pathNode('square', 'M80 80 H260 V260 H80 Z', { fill: { paint: solid('#d4a574') }, stroke: OUTLINE }),
  pathNode('circle', ellipsePath({ x: 330, y: 90, width: 170, height: 170 }), { fill: { paint: solid('#7fb069') }, stroke: OUTLINE }),
], ['square', 'circle']);

function KneadTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const knead = useKneadTool();
  // Read on every call, so a change in the panel reaches a stroke already under way.
  const live = useLatest(ctx.config);
  const tune = useMemo(() => ({ knead: { params: () => live.current } }), [live]);
  return <TrialSceneCanvas features={FEATURES} tools={{ knead }} scene={scene} trial={ctx.trial} tune={tune} />;
}

export const KneadLabDemo = pathLab({
  title: 'Knead',
  config,
  tools: [{ id: 'knead', label: 'Knead', icon: icon('path-tools:knead') }],
  initial: 'knead',
  Trial: KneadTrial,
});
