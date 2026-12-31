// apps/site/demos/platformer/sceneWorld.ts
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import { solid, type Fill } from '@weasel-js/paint';
import { asNodeId } from '@weasel-js/core';
import type { RectPose, Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { TextStyle, TextVerticalAlign } from '@weasel-js/text';
import type { SkeletonPose } from '@weasel-js/animator';
import { boneLocalPoses } from './boneRig';
import { COIN_R, ENEMY_H, ENEMY_W, type Coin, type Enemy } from './entities';
import { BALL_R, FLAG_H, FLAG_W, flagY, POLE_WIDTH, type Flagpole } from './flagpole';
import { ONEWAY, QUESTION, SOLID, SPIKE, SPIKE_PATH, TILE, tileAt, type Level } from './level';
import { BONE_LENGTH, BONE_WIDTH, PLAYER_SKELETON } from './skeleton';
import { COLORS } from './skin';
import type { GameRefs } from './world';

/** The node payloads this demo uses, all of them shapes the kit's built-in
 *  painters already know how to draw. */
export type WorldData =
  | { shape: 'rect' | 'ellipse'; fill: Fill }
  | { path: Path; fill: Fill }
  | { text: string; style: TextStyle; fill: Fill; verticalAlign?: TextVerticalAlign };

export type WorldLayer = 'tiles' | 'entities' | 'player';

export interface WorldNodeSpec {
  id: NodeId;
  kind: 'mark' | 'group';
  layer: WorldLayer;
  pose: RectPose;
  data: WorldData;
  parent?: NodeId;
}

const leaf = (id: string, layer: WorldLayer, pose: RectPose, data: WorldData): WorldNodeSpec => ({
  id: asNodeId(id),
  kind: 'mark',
  layer,
  pose,
  data,
});

export const coinId = (i: number) => asNodeId(`coin:${i}`);
export const enemyId = (i: number) => asNodeId(`enemy:${i}`);
export const enemyEyeId = (i: number) => asNodeId(`enemy:${i}:eye`);

/** Eye diameter, in world units — the immediate-mode skin's `2.5 * scale`. */
const EYE = 2.5;
export const boneId = (name: string) => asNodeId(`bone:${name}`);
export const POLE_ID = asNodeId('pole');
export const POLE_BALL_ID = asNodeId('pole:ball');
export const FLAG_ID = asNodeId('flag');

/** Question-block glyph size. */
const QUESTION_FONT = TILE * 0.6;

/**
 * Every tile in the level as its own leaf node. Inserted once and never
 * touched again — which is the whole point of putting them in the scene:
 * their painter output memoizes on `(node, pose, data)` and no frame that
 * leaves them alone pays for them.
 */
export function tileNodes(level: Level): WorldNodeSpec[] {
  const out: WorldNodeSpec[] = [];
  for (let cy = 0; cy < level.rows; cy++) {
    for (let cx = 0; cx < level.cols; cx++) {
      const t = tileAt(level, cx, cy);
      if (t === undefined || t === 0) continue;
      const x = cx * TILE;
      const y = cy * TILE;
      const id = `tile:${cx}:${cy}`;
      if (t === SOLID) {
        out.push(leaf(id, 'tiles', { x, y, width: TILE, height: TILE }, { shape: 'rect', fill: { paint: solid(COLORS.solid) } }));
        if (tileAt(level, cx, cy - 1) !== SOLID) {
          out.push(leaf(`${id}:cap`, 'tiles', { x, y, width: TILE, height: TILE * 0.16 }, { shape: 'rect', fill: { paint: solid(COLORS.solidTop) } }));
        }
      } else if (t === ONEWAY) {
        out.push(leaf(id, 'tiles', { x, y, width: TILE, height: TILE * 0.22 }, { shape: 'rect', fill: { paint: solid(COLORS.oneway) } }));
      } else if (t === QUESTION) {
        out.push(leaf(id, 'tiles', { x, y, width: TILE, height: TILE }, { shape: 'rect', fill: { paint: solid(COLORS.question) } }));
        out.push(leaf(`${id}:mark`, 'tiles',
          { x, y, width: TILE, height: TILE },
          {
            text: '?',
            style: { fontFamily: 'sans-serif', fontSize: QUESTION_FONT, align: 'center' },
            fill: { paint: { kind: 'solid', color: COLORS.questionMark } },
            verticalAlign: 'center',
          },
        ));
      } else if (t === SPIKE) {
        out.push(leaf(id, 'tiles',
          { x, y: y + TILE * 0.15, width: TILE, height: TILE * 0.85 },
          { path: SPIKE_PATH, fill: { paint: solid(COLORS.spike) } },
        ));
      }
    }
  }
  return out;
}

/** The pennant, its upright edge on the right, where the pole is. */
const FLAG_PATH = polygonFromPoints([{ x: FLAG_W, y: 0 }, { x: 0, y: FLAG_H / 2 }, { x: FLAG_W, y: FLAG_H }]);

/** The flag against its pole, with the player sliding at `slideY` or, at null, not yet on it. */
const flagPose = (pole: Flagpole, slideY: number | null): RectPose =>
  ({ x: pole.x - FLAG_W, y: flagY(pole, slideY), width: FLAG_W, height: FLAG_H });

/** Post, ball and flag. The flag's pose is rewritten as the player slides. */
export function flagpoleNodes(pole: Flagpole): WorldNodeSpec[] {
  return [
    leaf('pole', 'entities',
      { x: pole.x - POLE_WIDTH / 2, y: pole.topY, width: POLE_WIDTH, height: pole.baseY - pole.topY },
      { shape: 'rect', fill: { paint: solid(COLORS.pole) } }),
    leaf('pole:ball', 'entities',
      { x: pole.x - BALL_R, y: pole.topY - BALL_R * 1.4, width: BALL_R * 2, height: BALL_R * 2 },
      { shape: 'ellipse', fill: { paint: solid(COLORS.poleBall) } }),
    leaf('flag', 'entities',
      flagPose(pole, null),
      { path: FLAG_PATH, fill: { paint: solid(COLORS.goal) } }),
  ];
}

export function entityNodes(coins: Coin[], enemies: Enemy[]): WorldNodeSpec[] {
  return [
    ...coins.map((c, i) => leaf(`coin:${i}`, 'entities',
      { x: c.x - COIN_R, y: c.y - COIN_R, width: COIN_R * 2, height: COIN_R * 2 },
      { shape: 'ellipse', fill: { paint: solid(COLORS.coin) } })),
    ...enemies.flatMap((e, i) => [
      leaf(`enemy:${i}`, 'entities',
        { x: e.x - ENEMY_W / 2, y: e.y - ENEMY_H / 2, width: ENEMY_W, height: ENEMY_H },
        { shape: 'ellipse', fill: { paint: solid(COLORS.enemy) } }),
      leaf(`enemy:${i}:eye`, 'entities',
        { x: e.x, y: e.y, width: EYE, height: EYE },
        { shape: 'ellipse', fill: { paint: solid(COLORS.enemyEye) } }),
    ]),
  ];
}

const boneColor = (name: string): string =>
  name === 'torso' || name === 'hip' ? COLORS.torso : name === 'head' ? COLORS.head : COLORS.limb;

/** One node per bone, parented the way the joints are: a bone's pose is local
 *  to the bone it hangs off, and `RIGID_POSE_COMPOSITION` on the canvas is
 *  what turns that into world. `syncScene` writes eleven local poses a frame
 *  and never resolves a matrix. */
export function boneNodes(): WorldNodeSpec[] {
  return PLAYER_SKELETON.joints.map((j) => ({
    id: boneId(j.name),
    kind: 'mark' as const,
    layer: 'player' as const,
    pose: { x: 0, y: 0, width: BONE_LENGTH[j.name], height: BONE_WIDTH[j.name], rotation: 0 },
    data: {
      shape: j.name === 'head' ? ('ellipse' as const) : ('rect' as const),
      fill: { paint: solid(boneColor(j.name)) },
    },
    ...(j.parent != null ? { parent: boneId(j.parent) } : {}),
  }));
}

const OFFSCREEN: RectPose = { x: -1e5, y: -1e5, width: 0, height: 0 };

/**
 * Push one frame of simulation state onto the scene, the player's bones at
 * `pose` and the flag on `pole`. Every write goes through `setPose`/`update`, so this is the retained
 * tree carrying a moving world — the caller wraps it in `scene.untracked`,
 * which applies it without recording and notifies once.
 */
export function syncScene(
  scene: Scene<WorldData, WorldLayer, RectPose>, g: GameRefs, pole: Flagpole, pose: SkeletonPose,
): void {
  // Coins spin by narrowing: the ellipse collapses to a line at the quarter
  // points, which is the same read as the immediate-mode version.
  const spin = Math.abs(Math.cos(((g.clock % 1.2) / 1.2) * Math.PI * 2));
  g.coins.forEach((c, i) => {
    const id = coinId(i);
    if (!scene.get(id)) return;
    scene.setPose(id, c.taken ? OFFSCREEN : {
      x: c.x - Math.max(COIN_R * spin, 0.5),
      y: c.y - COIN_R,
      width: Math.max(COIN_R * spin, 0.5) * 2,
      height: COIN_R * 2,
    });
  });

  g.enemies.forEach((e, i) => {
    const id = enemyId(i);
    if (!scene.get(id)) return;
    const squash = 1 + Math.sin(e.phase * 8) * 0.12;
    const h = ENEMY_H * squash;
    const bottom = e.y + ENEMY_H / 2;
    scene.setPose(id, e.alive
      ? { x: e.x - ENEMY_W / 2, y: bottom - h, width: ENEMY_W, height: h }
      : OFFSCREEN);
    const eye = enemyEyeId(i);
    if (!scene.get(eye)) return;
    scene.setPose(eye, e.alive
      ? { x: e.x + Math.sign(e.vx) * ENEMY_W * 0.18 - EYE / 2, y: bottom - h * 0.7, width: EYE, height: EYE }
      : OFFSCREEN);
  });

  if (scene.get(FLAG_ID)) scene.setPose(FLAG_ID, flagPose(pole, g.slide?.y ?? null));

  const locals = boneLocalPoses(
    pose,
    { x: g.player.body.x, y: g.player.body.y + g.player.body.height / 2 },
    g.player.body.facing,
  );
  for (const [name, pose] of locals) {
    const id = boneId(name);
    if (scene.get(id)) scene.setPose(id, pose);
  }
}
