import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { SPIRO_KINDS, type SpiroContour, type SpiroKind } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { spiroNodeData, useSpiroTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { icon } from '../icons.gen';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  pointKind: f.enum<SpiroKind>('smooth', SPIRO_KINDS).toggle().label('New point kind'),
});

const FEATURES = [draw, pathTools.paths, pathTools.spiro];

/** The curve the lab opens on, in path edit. */
export const SEEDED_SPIRO = 'wave';

function spiroNode(id: string, contour: SpiroContour, color: string) {
  const { path, representation } = spiroNodeData([contour]);
  return pathNode(id, path, {
    representation,
    fill: contour.closed ? { paint: solid(color) } : null,
    stroke: solidStroke(color, 2),
  });
}

const createLabScene = () => labScene([
  spiroNode(SEEDED_SPIRO, {
    closed: false,
    points: [
      { x: 60, y: 300, kind: 'smooth' },
      { x: 160, y: 170, kind: 'smooth' },
      { x: 280, y: 280, kind: 'corner' },
      { x: 360, y: 150, kind: 'smooth' },
      { x: 440, y: 150, kind: 'left' },
      { x: 540, y: 260, kind: 'smooth' },
    ],
  }, '#4a7fd4'),
  spiroNode('loop', {
    closed: true,
    points: [
      { x: 600, y: 80, kind: 'smooth' },
      { x: 700, y: 120, kind: 'smooth' },
      { x: 660, y: 220, kind: 'smooth' },
      { x: 570, y: 170, kind: 'smooth' },
    ],
  }, '#d4a574'),
], [SEEDED_SPIRO]);

function SpiroTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const spiro = useSpiroTool();
  const { pointKind } = ctx.config;
  const tune = useMemo(() => ({ 'spiro.placePoint': { params: { kind: pointKind } } }), [pointKind]);
  return (
    <>
      <TrialSceneCanvas
        features={FEATURES} tools={{ spiro }} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: SEEDED_SPIRO }} tune={tune}
      />
      <LabPanel>
        <ActionBar group="spiro" />
      </LabPanel>
    </>
  );
}

export const SpiroLabDemo = pathLab({
  title: 'Spiro curves',
  config,
  tools: [{ id: 'spiro', label: 'Spiro', icon: icon('path-tools:spiro') }],
  Trial: SpiroTrial,
});
