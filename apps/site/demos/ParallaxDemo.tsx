import { useRef, useState } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import {
  asNodeId, HOME_VIEW, SceneCanvas, useScene, WeaselProvider, zoomAt,
  type CanvasSize, type ParallaxOptions, type RectPose, type RenderLayer, type View,
} from '@weasel-js/core';
import { edit, move, pick, transform, view as viewPreset } from '@weasel-js/editing/presets';
import { ellipsePath, polygonFromPoints, rectPath, type Path } from '@weasel-js/geom';
import { solid, solidFill, type Fill } from '@weasel-js/paint';
import { createParallaxLayer, createParallaxPlane, createTiledLayer } from '@weasel-js/parallax';
import { paths } from '@weasel-js/path-tools/presets';
import type { DrawCommand } from '@weasel-js/renderer';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { ZoomControl } from '@weasel-js/ui/components/ZoomControl';
import { DemoStage } from './DemoStage';

type NodeData = { path: Path; fill: Fill } | { fill: null };

const W = 600, H = 400;
const ZOOM = { min: 0.5, max: 3 };

// Every view keeps the stage's bottom edge, `height` px down, on world y = H, whatever moved it or resized the
// stage, so no zoom, pan or taller stage can lift the ground off its bottom edge.
const pinGround = (v: View, height: number): View => ({ ...v, y: H - height / v.scale.y });

const filled = (path: Path, color: string): DrawCommand => ({ kind: 'path', path, fill: solidFill(color) });
const painted = (id: string, commands: DrawCommand[]): RenderLayer<unknown> =>
  ({ id, label: id, space: 'world', draw: () => commands });

/** Three puffs across the bottom of the box, and a smaller one on top. */
const cloud = (x: number, y: number, w: number, h: number): DrawCommand[] => [
  { x, y: y + h * 0.35, width: w * 0.45, height: h * 0.65 },
  { x: x + w * 0.55, y: y + h * 0.3, width: w * 0.45, height: h * 0.7 },
  { x: x + w * 0.25, y: y + h * 0.2, width: w * 0.5, height: h * 0.8 },
  { x: x + w * 0.3, y, width: w * 0.4, height: h * 0.55 },
].map((puff) => filled(ellipsePath(puff), '#c7e0f5'));

// Each is drawn once; `createTiledLayer` below repeats it, so panning never runs out of sky or ground.
const CLOUDS = painted('clouds', [
  ...cloud(40, 30, 90, 40), ...cloud(220, 60, 120, 35), ...cloud(420, 20, 100, 45), ...cloud(650, 50, 110, 38), ...cloud(880, 35, 95, 42),
]);
const EARTH = painted('earth', [filled(rectPath(-200, 320, 1600, 80), '#a0875a')]);

// Hills and trees are scene nodes on layers that carry `parallax`, so they
// paint through their plane, and a click, marquee, drag, resize or rotate
// lands on them where they are drawn. Sky and ground stay paint: tiled render
// layers under planes.
type LayerId = 'hills' | 'trees';
const leaf = (id: string, layer: LayerId, pose: RectPose, path: Path, color: string, parent?: string) =>
  ({ id: asNodeId(id), kind: 'mark' as const, layer, pose, parent: parent ? asNodeId(parent) : null, data: { path, fill: { paint: solid(color) } } });

// A half-sine bump across the top of the box, flat along the bottom: the sweep starts and ends on the bottom
// corners, and closing it draws the base.
const hill = (id: string, x: number, y: number, w: number, h: number, color: string) => {
  const N = 16;
  const top = Array.from({ length: N + 1 }, (_, i) => ({ x: (i / N) * w, y: i === N ? h : h * (1 - Math.sin((Math.PI * i) / N)) }));
  return leaf(id, 'hills', { x, y, width: w, height: h }, polygonFromPoints(top), color);
};

// A tree is a group of its foliage and trunk: foliage over the top three
// quarters of the box, trunk centered below it.
const tree = (id: string, x: number, y: number, w: number, h: number) => {
  const fh = h * 0.75, tw = w * 0.25;
  return [
    { id: asNodeId(id), kind: 'group' as const, layer: 'trees' as const, pose: { x, y, width: w, height: h }, parent: null, data: { fill: null } },
    leaf(`${id}-foliage`, 'trees', { x: 0, y: 0, width: w, height: fh },
      polygonFromPoints([{ x: w / 2, y: 0 }, { x: w, y: fh }, { x: 0, y: fh }]), '#3d5a3d', id),
    leaf(`${id}-trunk`, 'trees', { x: (w - tw) / 2, y: fh, width: tw, height: h - fh },
      rectPath(0, 0, tw, h - fh), '#5a3a1f', id),
  ];
};
const NODES = [
  hill('h1', 20, 260, 220, 60, '#8ba898'), hill('h2', 280, 250, 280, 70, '#7a9586'),
  hill('h3', 600, 255, 260, 65, '#8ba898'), hill('h4', 900, 260, 240, 60, '#7a9586'),
  ...tree('t1', 60, 340, 25, 50), ...tree('t2', 180, 350, 30, 45), ...tree('t3', 320, 345, 28, 48),
  ...tree('t4', 470, 355, 22, 42), ...tree('t5', 580, 348, 32, 46),
];

// How fast each plane pans and zooms against the camera: under 1 is farther away than the ground, over 1 nearer.
const DEPTH = {
  sky: { pan: 0.1, zoom: 0 },
  hills: { pan: 0.4, zoom: 0.3 },
  ground: { pan: 1, zoom: 1 },
  trees: { pan: 1.3, zoom: 1.5 },
};
type Plane = keyof typeof DEPTH;
const opts = (p: Plane, zoomParallax: boolean, anchorX: number): ParallaxOptions => ({
  pan: DEPTH[p].pan,
  zoom: zoomParallax ? DEPTH[p].zoom : 1,
  anchor: { x: anchorX, y: 0 },
});

/** Sky and ground: a plane to move each by, and the canvas's `layers` entries that draw through them. */
function backdrop() {
  const sky = createParallaxPlane(opts('sky', false, 0));
  const ground = createParallaxPlane(opts('ground', false, 0));
  return {
    sky,
    ground,
    layers: {
      sky: {
        layer: createParallaxLayer<unknown>({
          id: 'parallax-sky', label: 'Sky', parallax: sky,
          source: [createTiledLayer<unknown>({ id: 'sky-tiled', label: 'Sky', source: [CLOUDS], period: 1000 })],
        }),
        before: 'scene:hills',
      },
      ground: {
        layer: createParallaxLayer<unknown>({
          id: 'parallax-ground', label: 'Ground', parallax: ground,
          source: [createTiledLayer<unknown>({
            id: 'ground-tiled', label: 'Ground', source: [EARTH],
            // The rect starts 200 units left of its cell, so the tiling has to be told, or the copy left of the
            // view never draws.
            period: 1600, bleed: 200,
          })],
        }),
        before: 'scene:trees',
      },
    },
  };
}

export function ParallaxDemo() {
  return <WeaselProvider><Landscape /></WeaselProvider>;
}

function Landscape() {
  const scene = useScene<NodeData, LayerId>({
    systemLayers: [
      { id: 'hills', parallax: opts('hills', false, 0) },
      { id: 'trees', parallax: opts('trees', false, 0) },
    ],
    initial: NODES,
  });
  const [view, setView] = useState<View>(HOME_VIEW);
  const size = useRef<CanvasSize>({ width: W, height: H });
  const [zoomParallax, setZoomParallax] = useState(false);
  const animator = useAnimator();
  const [{ sky, ground, layers }] = useState(backdrop);

  // The planes as last written, so an intro frame and the zoom toggle each
  // change their own half and keep the other's.
  const written = useRef({ zoom: false, anchorX: 0 });

  // One writer for every plane: the two render-layer planes, and the two
  // scene layers — written untracked, since a frame of an intro is not an edit.
  const apply = (zoom: boolean, anchorX: number) => {
    written.current = { zoom, anchorX };
    sky.set(opts('sky', zoom, anchorX));
    ground.set(opts('ground', zoom, anchorX));
    scene.untracked(() => {
      scene.setLayerParallax('hills', opts('hills', zoom, anchorX));
      scene.setLayerParallax('trees', opts('trees', zoom, anchorX));
    });
  };
  const onViewChange = (v: View) => setView(pinGround(v, size.current.height));
  const onResize = (next: CanvasSize) => {
    size.current = next;
    setView((v) => pinGround(v, next.height));
  };
  const zoomTo = (z: number) =>
    onViewChange(zoomAt(view, { x: size.current.width / 2, y: size.current.height }, z / view.scale.x, ZOOM));
  const playIntro = () => animator.tween({
    from: -1200, to: 0, ms: 1400, easing: 'easeOutCubic',
    onTick: (x) => apply(written.current.zoom, x), cancelKey: 'intro',
  });

  return (
    <>
      <div className="ckd-toolbar">
        <Button onClick={playIntro}>play intro</Button>
        <Button onClick={() => onViewChange(HOME_VIEW)}>reset view</Button>
        <ZoomControl zoom={view.scale.x} {...ZOOM} onZoomInput={zoomTo} onZoomChange={zoomTo} />
        <Checkbox isSelected={zoomParallax} onChange={(on) => { setZoomParallax(on); apply(on, written.current.anchorX); }}>
          per-plane zoom
        </Checkbox>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas
          features={[viewPreset, pick, move, transform, edit, paths]}
          className="ckd-canvas"
          scene={scene}
          view={view}
          onViewChange={onViewChange}
          onResize={onResize}
          viewport={{ zoom: ZOOM, touchZoom: ZOOM }}
          selection={{ mode: 'multiple' }}
          layers={layers}
        />
      </DemoStage>
    </>
  );
}
