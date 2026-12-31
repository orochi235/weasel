import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { PathBuilder } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  n: f.number(4).range(2, 8).step(1).label('Every Nth: N'),
});

/** A closed flower: smooth petal tips between corner notches. */
function flower() {
  const petals = 8, step = (Math.PI * 2) / petals;
  const at = (r: number, a: number) => ({ x: 300 + r * Math.cos(a), y: 220 + r * Math.sin(a) });
  const b = new PathBuilder().moveTo(at(70, 0).x, at(70, 0).y);
  for (let k = 0; k < petals; k++) {
    const angle = (k + 0.5) * step;
    const from = at(70, k * step), tip = at(170, angle), to = at(70, (k + 1) * step);
    // The tip's handles run along the rim, so it is smooth.
    const h = { x: -Math.sin(angle) * 45, y: Math.cos(angle) * 45 };
    b.curveTo(from.x, from.y, tip.x - h.x, tip.y - h.y, tip.x, tip.y)
      .curveTo(tip.x + h.x, tip.y + h.y, to.x, to.y, to.x, to.y);
  }
  return b.close().build();
}

const FEATURES = [draw, pathTools.paths, pathTools.anchorSelection];
/** Every fourth anchor, as Every Nth would pick them at the panel's default. */
const OPENING = { id: 'path', anchors: [0, 4, 8, 12] };

const createLabScene = () =>
  labScene([pathNode('path', flower(), { fill: { paint: solid('#f2c6de') }, stroke: solidStroke('#3b4252', 2) })], ['path']);

function AnchorSelectTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const { n } = ctx.config;
  const tune = useMemo(() => ({ selectEveryNthAnchor: { params: { n } } }), [n]);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={OPENING} tune={tune} />
      <LabPanel>
        <ActionBar group={pathToolsGroups.anchorSelection} />
      </LabPanel>
    </>
  );
}

export const AnchorSelectLabDemo = pathLab({ title: 'Anchor selection along a path', config, Trial: AnchorSelectTrial });
