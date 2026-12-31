import { pathNode } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { clamp } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { createDrapePreset } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { useMemo } from 'react';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const RADIUS_MIN = 10, RADIUS_MAX = 600, RADIUS_STEP = 5;

/** The radius a wheel scrub writes back: the drape reaches wider than the Radius slider runs, so hold it to the slider's range and step. */
export const scrubbedRadius = (px: number) => clamp(Math.round(px / RADIUS_STEP) * RADIUS_STEP, RADIUS_MIN, RADIUS_MAX);

const config = f.schema({
  drape: f.boolean(true).label('Drape'),
  radius: f.number(160).range(RADIUS_MIN, RADIUS_MAX).step(RADIUS_STEP).suffix('px').label('Radius'),
  falloff: f.enum('smooth', ['smooth', 'linear', 'sharp']).label('Falloff'),
});

/** A wave of smooth anchors, 60 apart. */
const WAVE = Array.from({ length: 9 }, (_, i) => ({ x: 60 + 60 * i, y: i % 2 ? 260 : 160 }))
  .map((p, i, pts) => (i === 0 ? `M${p.x} ${p.y}` : `C${pts[i - 1]!.x + 25} ${pts[i - 1]!.y} ${p.x - 25} ${p.y} ${p.x} ${p.y}`))
  .join(' ');

const createLabScene = () => labScene([pathNode('path', WAVE, { stroke: solidStroke('#3478f6', 2) })], ['path']);

function DrapeTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  // Read as each drag starts, so the preset, and with it the canvas's features, never rebuilds.
  const live = useLatest(ctx);
  const features = useMemo(() => [pick, move, pathTools.paths, createDrapePreset(() => {
    const { drape, radius, falloff } = live.current.config;
    return drape
      ? { radiusPx: radius, falloff, onRadius: (px: number) => live.current.setConfig('radius', scrubbedRadius(px)) }
      : null;
  })], [live]);
  return <TrialSceneCanvas features={features} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} />;
}

export const DrapeLabDemo = pathLab({ title: 'Drape', config, Trial: DrapeTrial });
