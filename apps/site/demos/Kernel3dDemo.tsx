import { useMemo, useRef, useState } from 'react';
import { byteHex, solid } from '@weasel-js/paint';
import {
  IDENTITY_POSE_COMPOSITION, asNodeId, createLodState, type CanvasSize, type RenderLayer, SceneCanvas, useScene,
  WeaselProvider,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { useLatest } from '@weasel-js/react';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { lerp, RAD_TO_DEG, wrapAngle, polygonFromPoints, polylineFromPoints } from '@weasel-js/geom';
import { dot, multiply, quatFromAxisAngle, sub, transformPoint4, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import {
  cameraEye, createCameraRigContribution, cameraViewProjection, createCamera, createCameraDep, createPickNearest, createPoseDescriptor,
  drawnNodes3d, ndcToScreen, pose3, poseMatrix, useOrbitTool, withAabb,
  type Camera3d, type Pose3, type Viewport3d, type World3d,
} from '@weasel-js/kernel3d';
import styles from './Kernel3dDemo.module.css';
import { decimal, qty } from '@weasel-js/quantity';
import { DemoStage } from './DemoStage';
import { pick } from '@weasel-js/editing/presets';

const W = 620, H = 400;
const LIGHT: Vec3 = { x: 0.4, y: 0.8, z: 0.45 };
const EDGE = { color: '#14100b' };

interface Solid { rgb: readonly [number, number, number] }

const solidAt = (pose: Pose3, rgb: Solid['rgb']) =>
  ({ kind: 'mark' as const, layer: 'solids' as const, pose, data: { rgb } });

const SOLIDS = [
  solidAt(pose3({ x: -2.2, y: 0.5, z: 0 }), [224, 108, 79]),
  solidAt(pose3({ x: 0, y: 0.7, z: 0 }, { x: 1.4, y: 1.4, z: 1.4 },
    quatFromAxisAngle({ x: 0, y: 1, z: 0 }, Math.PI / 5)), [79, 157, 224]),
  solidAt(pose3({ x: 2.2, y: 0.75, z: -1 }, { x: 1, y: 1.5, z: 1 }), [111, 191, 115]),
];

const BRICK: Solid['rgb'] = [214, 176, 92];
/** Eight bricks in a group, which draws as the one box around them once that box is under 90 px across. */
const PILE = [
  {
    id: asNodeId('pile'), kind: 'group' as const, layer: 'solids' as const, pose: pose3({ x: 0, y: 0, z: 2.5 }), data: { rgb: BRICK },
    lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 90 }],
  },
  ...Array.from({ length: 8 }, (_, i) => ({
    ...solidAt(pose3({ x: (i & 1) - 0.5, y: 0.2 + (i >> 2) * 0.5, z: 2.5 + ((i >> 1) & 1) * 0.5 }, { x: 0.8, y: 0.4, z: 0.4 }), BRICK),
    parent: asNodeId('pile'),
  })),
];

/** Corner `i` of the unit cube: bit 0 is x, bit 1 is y, bit 2 is z. */
const CORNERS: Vec3[] = Array.from({ length: 8 }, (_, i) => ({
  x: i & 1 ? 0.5 : -0.5, y: i & 2 ? 0.5 : -0.5, z: i & 4 ? 0.5 : -0.5,
}));
const FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];

type Clip = readonly [number, number, number, number];
/** Signed distance to GL's near plane, `z = -w`; the camera draws where it is `>= 0`. */
const nearSide = (p: Clip) => p[2] + p[3];

/**
 * The part of a polygon, or with `closed` false a polyline, in front of the near plane, on
 * screen. Each edge crossing the plane is cut there, so a shape the eye is over keeps what it
 * draws. `null` when too little is left to draw.
 */
const toScreen = (m: Mat4, pts: readonly Vec3[], closed: boolean, size: CanvasSize): { x: number; y: number }[] | null => {
  const clip = pts.map((p) => transformPoint4(m, p));
  const kept: Clip[] = [];
  clip.forEach((a, i) => {
    const da = nearSide(a);
    if (da >= 0) kept.push(a);
    if (!closed && i === clip.length - 1) return;
    const b = clip[(i + 1) % clip.length]!;
    const db = nearSide(b);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      kept.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]);
    }
  });
  if (kept.length < (closed ? 3 : 2) || kept.some((p) => !(p[3] > 0))) return null;
  return kept.map((p) => ndcToScreen({ x: p[0] / p[3], y: p[1] / p[3] }, { x: 0, y: 0, ...size }));
};

const polygon = (pts: readonly { x: number; y: number }[], close: boolean) =>
  (close ? polygonFromPoints(pts) : polylineFromPoints(pts));

const hex = (rgb: Solid['rgb'], k: number) =>
  `#${rgb.map((c) => byteHex(c * k)).join('')}`;

export function groundGrid(vp: Mat4, size: CanvasSize): DrawCommand[] {
  const out: DrawCommand[] = [];
  for (let i = -5; i <= 5; i++) {
    for (const [a, b] of [[{ x: i, y: 0, z: -5 }, { x: i, y: 0, z: 5 }], [{ x: -5, y: 0, z: i }, { x: 5, y: 0, z: i }]]) {
      const line = toScreen(vp, [a, b], false, size);
      if (line) out.push({ kind: 'path', path: polygon(line, false), stroke: { paint: { color: '#3a2f24' }, width: { px: 1 } } });
    }
  }
  return out;
}

/**
 * The kernel hosts a renderer rather than owning one, so this is the whole
 * renderer: each box's corners through the camera, back faces dropped, boxes
 * painted far to near. Everything else on the page is the kit's own.
 */
function solidsLayer(camera: Camera3d, world: World3d<Solid, 'solids'>): RenderLayer<unknown> {
  const eye = cameraEye(camera);
  const distance = (p: Pose3) => dot(sub(p.position, eye), sub(p.position, eye));
  return {
    id: 'solids',
    label: 'Solids',
    space: 'screen',
    draw: (_data, _view, size) => {
      const vp = cameraViewProjection(camera, size.width / size.height);
      const out = groundGrid(vp, size);
      // What each node draws as at its size: a group as its box from afar, and nothing of its own near.
      const far = drawnNodes3d(world, { dpr: size.dpr })
        .filter((d) => d.node.kind === 'mark' || d.rung === 'box')
        .map((d) => ({ pose: d.rung === 'box' ? withAabb(d.pose, d.box!) : d.pose, data: d.node.data }))
        .sort((a, b) => distance(b.pose) - distance(a.pose));
      for (const { pose, data } of far) {
        const model = poseMatrix(pose);
        const world = CORNERS.map((c) => {
          const [x, y, z] = transformPoint4(model, c);
          return { x, y, z };
        });
        const mvp = multiply(vp, model);
        for (const face of FACES) {
          const center = face.reduce((s, i) => ({ x: s.x + world[i].x / 4, y: s.y + world[i].y / 4, z: s.z + world[i].z / 4 }), { x: 0, y: 0, z: 0 });
          const outward = sub(center, pose.position);
          if (dot(outward, sub(eye, center)) <= 0) continue;
          const pts = toScreen(mvp, face.map((i) => CORNERS[i]!), true, size);
          if (!pts) continue;
          const lit = Math.max(0, dot(outward, LIGHT) / Math.sqrt(dot(outward, outward)));
          out.push({
            kind: 'path',
            path: polygon(pts, true),
            fill: { paint: solid(hex(data.rgb, 0.45 + 0.65 * lit)) },
            stroke: { paint: EDGE, width: { px: 1 } },
          });
        }
      }
      return out;
    },
  };
}

const deg = (r: number) => qty(wrapAngle(r, 'sign') * RAD_TO_DEG, decimal({ places: 1, grouping: false })).text.padStart(6, '\u2007');

/**
 * Three boxes and a pile of bricks on a `<SceneCanvas>` whose scene holds `Pose3`s. The kit's own
 * select tool, marquee and selection outline run unchanged: the kernel's
 * `poseDescriptor` answers every bounds question with the box's projected
 * screen rectangle, and its `pickEvery` casts a ray. The view stays at
 * identity, so the kit's world point is the canvas pixel a ray starts from.
 */
export function Kernel3dDemo() {
  const scene = useScene<Solid, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }], initial: [...SOLIDS, ...PILE] });
  const [camera, setCamera] = useState(() =>
    createCamera({ distance: 11, pitch: 0.45, yaw: 0.6, target: { x: 0, y: 0.5, z: 0 } }));
  const cameraRef = useLatest(camera);
  const size = useRef<CanvasSize>({ width: W, height: H });

  const world = useMemo(() => ({
    scene,
    viewport: (): Viewport3d => ({ camera: cameraRef.current, ...size.current }),
    lod: createLodState(),
  }), [cameraRef, scene]);
  const poseDescriptor = useMemo(() => createPoseDescriptor(world), [world]);
  const pickEvery = useMemo(() => createPickNearest(world), [world]);

  const rig = useMemo(() => createCameraRigContribution(createCameraDep(world, { set: setCamera })), [world]);
  const orbit = useOrbitTool();

  const layer = useMemo(() => solidsLayer(camera, world), [camera, world]);

  return (
    <WeaselProvider>
      <div className={styles.demo}>
        <div className={styles.toolbar}>
          <ToolPalette orientation="horizontal" />
          <span className={styles.readout}>
            yaw {deg(camera.yaw)}°  pitch {deg(camera.pitch)}°  distance {camera.distance.toFixed(2).padStart(6, '\u2007')}
          </span>
        </div>
        <DemoStage width={W} height={H}>
          <SceneCanvas
            className="ckd-canvas"
            backgroundFill={{ color: '#1e1610' }}
            scene={scene}
            features={[pick]}
            tools={{ orbit }}
            ambient={[rig]}
            poseDescriptor={poseDescriptor}
            geometry={{ pickEvery }}
            onResize={(next) => { size.current = next; }}
            layers={{
              // Faces need depth order across nodes, which a per-node painter cannot give.
              scene: { drawOne: () => [] },
              solids: { layer, before: 'scene' },
            }}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
