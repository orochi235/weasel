import {
  asNodeId, createScene, nodeAsShown, pathNode, type RectPose, type RenderLayer, type Scene, shownNodeOf,
} from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { DEG_TO_RAD, type Path, PathBuilder, pathInWorld } from '@weasel-js/geom';
import { type ConfigOf, f, TrialSceneCanvas, useTrialConfigChange, useTrialScene } from '@weasel-js/labkit';
import { solid, type Stroke } from '@weasel-js/paint';
import { useGirthTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { strokeToPath } from '@weasel-js/stroke';
import { useLayoutEffect, useMemo } from 'react';
import { icon } from '../icons.gen';
import { pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  width: f.number(14).range(1, 40).step(1).suffix('px').label('Base width'),
  cap: f.enum('round', ['butt', 'round', 'square']).label('Cap'),
  join: f.enum('round', ['miter', 'round', 'bevel']).label('Join'),
  nib: f.boolean(true).label('Nib'),
  nibAngle: f.number(30).range(-90, 90).step(1).suffix('°').label('Nib angle'),
  nibRatio: f.number(0.15).range(0, 1).step(0.05).label('Nib thinnest'),
  reach: f.number(6).range(2, 24).step(1).suffix('px').label('Grab reach'),
  outline: f.boolean(false).label('Show strokeToPath outline'),
});
type Config = ConfigOf<typeof config>;
type Data = { path?: Path; stroke?: Stroke; fill?: null };
type LabScene = Scene<Data, 'default', RectPose>;
type Style = Pick<Config, 'width' | 'cap' | 'join' | 'nib' | 'nibAngle' | 'nibRatio'>;

const FEATURES = [draw, pathTools.paths];

const radians = (deg: number) => deg * DEG_TO_RAD;

/** An S-curve across the trial, `y` down from the top: three anchors. */
const wave = (y: number): Path =>
  new PathBuilder().moveTo(60, y + 20).curveTo(180, y - 40, 300, y + 80, 440, y + 10).lineTo(520, y + 40).build();

/** A row of cursive loops on a baseline at `y`, each up one way and down another. */
function handwriting(y: number): Path {
  const b = new PathBuilder().moveTo(40, y);
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 80;
    b.curveTo(x + 40, y - 10, x + 60, y - 80, x + 40, y - 95)
      .curveTo(x + 25, y - 105, x + 10, y - 80, x + 30, y - 30)
      .curveTo(x + 40, y - 5, x + 60, y, x + 80, y);
  }
  return b.build();
}

function strokeNode(id: string, path: Path, color: string, style: Partial<Stroke> = {}) {
  const stroke: Stroke = { paint: solid(color), width: 8, cap: 'round', join: 'round', ...style };
  return pathNode(id, path, { fill: null, stroke });
}

function createLabScene(): LabScene {
  const scene = createScene<Data, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      strokeNode('plain', wave(40), '#5b7c99'),
      strokeNode('two-sided', wave(130), '#7fb069', { vertexWidths: [2, { left: 4, right: 16 }, 4] }),
      strokeNode('dashed', wave(220), '#d4a574', { vertexWidths: [14, 4, 14], dash: [20, 10], cap: 'butt' }),
      strokeNode('markers', wave(310), '#a48bd4', { vertexWidths: [4, 16, 6], markerStart: 'circle', markerEnd: 'arrow' }),
      strokeNode('handwriting', handwriting(520), '#2d2a32', { width: 14, nib: { angle: radians(30), ratio: 0.15 } }),
    ],
  });
  // The handwriting is what the style controls start on, and their defaults are its style.
  scene.setSelection([asNodeId('handwriting')]);
  return scene;
}

/** Every stroke's region as `strokeToPath` answers it, outlined in a
 *  hairline over the drawn ribbon: each read as the canvas draws it, with a gesture's preview and in world. */
export function outlineLayer(scene: LabScene): RenderLayer<unknown> {
  return {
    id: 'stroke-outline',
    label: 'strokeToPath outline',
    draw: () => scene.renderOrderNodes().flatMap((stored) => {
      if (stored.kind !== 'mark') return [];
      const shown = nodeAsShown(scene.overrides, stored);
      const { path, stroke } = shown.data ?? {};
      const pose = shownNodeOf(scene, stored.id)?.pose as RectPose | undefined;
      if (shown.hidden || !path || !stroke || !pose) return [];
      return [{
        kind: 'path' as const,
        path: strokeToPath(pathInWorld(path, pose), stroke),
        stroke: { paint: { color: '#e0218a' }, width: { px: 1 } },
      }];
    }),
  };
}

/** The stroke fields a change of `key` in the panel writes onto `stroke`: a nib slider moves only a nib the
 *  stroke has, and only the Nib checkbox adds or removes one. */
function fieldsFor(key: keyof Style, style: Style, stroke: Stroke): Partial<Stroke> {
  if (key === 'width' || key === 'cap' || key === 'join') return { [key]: style[key] };
  if (key === 'nib') return { nib: style.nib ? { angle: radians(style.nibAngle), ratio: style.nibRatio } : undefined };
  const nib = stroke.nib;
  if (!nib) return {};
  return { nib: key === 'nibAngle' ? { ...nib, angle: radians(style.nibAngle) } : { ...nib, ratio: style.nibRatio } };
}

const STYLE_KEYS = ['width', 'cap', 'join', 'nib', 'nibAngle', 'nibRatio'] as const satisfies readonly (keyof Style)[];

/** The panel style `stroke` shows, over `style` for what it does not say: a width in screen pixels, a nib's angle
 *  and ratio while it has none. */
function styleOf(stroke: Stroke, style: Style): Style {
  const { nib } = stroke;
  return {
    width: typeof stroke.width === 'number' ? stroke.width : style.width,
    cap: stroke.cap ?? style.cap,
    join: stroke.join ?? style.join,
    nib: nib !== undefined,
    nibAngle: nib ? Math.round((nib.angle / DEG_TO_RAD) * 1e6) / 1e6 : style.nibAngle,
    nibRatio: nib ? nib.ratio : style.nibRatio,
  };
}

/** Writes a change of the panel's style settings onto the selected strokes, inside the settings change's undo
 *  step: one Undo takes back the panel and the strokes together. The panel shows the first selected stroke's
 *  style, as the selection changes and as an edit or undo changes the stroke, without a step of its own. */
function useStyleControls(scene: LabScene, ctx: PathTrial<typeof config, Data>['ctx']): void {
  const { showConfig } = ctx;
  const latest = useLatest(ctx.config);
  useLayoutEffect(() => {
    const show = () => {
      const id = scene.getSelection().find((s) => scene.get(s)?.data?.stroke);
      const stroke = id === undefined ? undefined : scene.get(id)?.data?.stroke;
      if (!stroke) return;
      const shown = styleOf(stroke, latest.current);
      for (const k of STYLE_KEYS) showConfig(k, shown[k]);
    };
    show();
    return scene.subscribe(show);
  }, [scene, latest, showConfig]);

  useTrialConfigChange<Config>((config, prev) => {
    const changed = STYLE_KEYS.filter((k) => config[k] !== prev[k]);
    if (changed.length === 0) return;
    scene.batch('Stroke style', () => {
      for (const id of scene.getSelection()) {
        const node = scene.get(id);
        const stroke = node?.data?.stroke;
        if (node?.kind !== 'mark' || !stroke) continue;
        const next = changed.reduce<Stroke>((acc, k) => {
          const fields = fieldsFor(k, config, acc);
          return Object.keys(fields).length === 0 ? acc : { ...acc, ...fields };
        }, stroke);
        if (next === stroke) continue;
        if (next.nib === undefined) delete next.nib;
        scene.update(id, { data: { ...node.data, stroke: next } });
      }
    });
  });
}

function StrokeWidthTrial({ ctx }: PathTrial<typeof config, Data>) {
  const scene = useTrialScene(ctx, createLabScene);
  useStyleControls(scene, ctx);
  const { reach, outline } = ctx.config;
  const girth = useGirthTool({ reachPx: reach });
  const layers = useMemo(() => (outline ? { outline: { layer: outlineLayer(scene) } } : {}), [outline, scene]);
  return <TrialSceneCanvas features={FEATURES} tools={{ girth }} layers={layers} scene={scene} trial={ctx.trial} />;
}

export const StrokeWidthLabDemo = pathLab({
  title: 'Stroke width and nib',
  config,
  tools: [{ id: 'girth', label: 'Girth', icon: icon('path-tools:girth') }],
  initial: 'girth',
  Trial: StrokeWidthTrial,
});
