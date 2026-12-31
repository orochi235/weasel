import { useEffect, useMemo, useRef, useState } from 'react';
import { RIGID_POSE_COMPOSITION, SceneCanvas, WeaselProvider, defaultDrawOne, useScene } from '@weasel-js/core';
import { blur, textCommandFromRuns, type DrawCommand, type Effect } from '@weasel-js/renderer';
import { rectPath } from '@weasel-js/geom';
import { createSlew } from '@weasel-js/animator';
import { useAnimator } from '@weasel-js/animator/react';
import { createParallaxLayer } from '@weasel-js/parallax';
import { createTextPreset } from '@weasel-js/text-tools';
import type { Dims, LayerGroup, RectPose, RenderLayer, SceneCanvasApi } from '@weasel-js/core';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { useVisibleRaf } from '@weasel-js/react';
import { useVisiblePoll } from '../useVisiblePoll';
import { CAM_SCALE, cameraView, followCamera } from './platformer/camera';
import { WORLD } from './platformer/worldLevel';
import { backdropBand, COLORS, drawCallouts, drawEnding, drawSky } from './platformer/skin';
import { createEnemies, ENEMY_H, ENEMY_W } from './platformer/entities';
import { createFrameTimer } from './platformer/frameTimer';
import { createPlayerPose } from './platformer/playerPose';
import { usePlatformerAudio } from './platformer/usePlatformerAudio';
import { usePlatformerInput } from './platformer/useInput';
import {
  boneNodes,
  entityNodes,
  flagpoleNodes,
  syncScene,
  tileNodes,
  type WorldData,
  type WorldLayer,
} from './platformer/sceneWorld';
import {
  frameWorld,
  freshGame,
  POLE,
  SHAKE_DURATION,
  SHAKE_MAGNITUDE,
  type GameRefs,
} from './platformer/world';
import num from '@weasel-js/theme/numeric.module.css';
import { DemoStage } from './DemoStage';
import css from './SceneScrollerDemo.module.css';

const W = 720;
const H = 405;
const OPENING: Dims = { width: W, height: H };
const TEXT = createTextPreset({ editor: false });

/** The concussion blur, in px of radius. Each knock adds `perHit` and the
 *  total clears at a fixed rate, so one knock is gone in `clearSeconds` and
 *  knocks landing before it clears stack, up to `max`. */
const BONK_BLUR = { perHit: 6, clearSeconds: 6, riseSeconds: 0.12, max: 18 };

export function SceneScrollerDemo() {
  const [run, setRun] = useState(0);
  return (
    <WeaselProvider>
      {/* Remounting is the restart: the scene's initial node set is the level. */}
      <SceneScrollerDemoInner key={run} onRestart={() => setRun((n) => n + 1)} />
    </WeaselProvider>
  );
}

function SceneScrollerDemoInner({ onRestart }: { onRestart: () => void }) {
  const animator = useAnimator();
  // The game's keys are live only while focus is on the canvas, so the page scrolls, and the toolbar's buttons and
  // the stage's resize handle keep their own.
  const stage = useRef<HTMLDivElement>(null);
  const input = usePlatformerInput(stage);
  const [initialGame] = useState(freshGame);
  const game = useRef<GameRefs>(initialGame);

  const scene = useScene<WorldData, WorldLayer, RectPose>({
    systemLayers: [{ id: 'tiles' }, { id: 'entities' }, { id: 'player' }],
    // The player's eleven bones are a parented chain, so a bone's pose is
    // local to the bone it hangs off. Everything else in this scene is a
    // root, where local and world are the same value.
    composition: RIGID_POSE_COMPOSITION,
    initial: useMemo(
      () => [
        ...tileNodes(WORLD),
        ...entityNodes(initialGame.coins, initialGame.enemies),
        ...flagpoleNodes(POLE),
        ...boneNodes(),
      ],
      [initialGame],
    ),
    // The loop rewrites poses every frame; re-rendering this component for
    // each of those writes would undo the point of the imperative camera.
    subscribe: false,
  });

  /** Where the run stands: not yet started, playing, paused by the user, or over (won or lost), after which only
   *  `restart`, which remounts, starts another. */
  const [phase, setPhase] = useState<'ready' | 'running' | 'paused' | 'over'>('ready');
  const running = phase === 'running';
  /** Whether the tick has seen the run end, so it moves to 'over' once rather than every frame. */
  const ended = useRef(false);
  const canvas = useRef<SceneCanvasApi | null>(null);
  // The frame loop reads it, so it lives in a ref and a resize costs no render.
  const dims = useRef<Dims>(OPENING);
  const initialView = useMemo(() => cameraView(game.current.camera, OPENING), []);

  // `impact` is what the knocks have added and not yet cleared; `blur` follows
  // it with a short rise so a knock doesn't snap on. Both are stepped by the
  // frame loop and read by the group's effects thunk, so the blur costs no render.
  const { impact, blur: blurRadius } = useMemo(() => ({
    impact: createSlew({ fall: BONK_BLUR.perHit / BONK_BLUR.clearSeconds }),
    blur: createSlew({ rise: BONK_BLUR.perHit / BONK_BLUR.riseSeconds }),
  }), []);
  const sound = usePlatformerAudio(animator, () => {
    // eslint-disable-next-line react-hooks/immutability -- a slew is steered by writing its fields
    impact.value = Math.min(impact.value + BONK_BLUR.perHit, BONK_BLUR.max);
  });
  const { hooks, beginFrame, endFrame, stats: soundStats } = sound;

  // The world is the sky, the three parallax bands and the scene, consecutive
  // in the stack below, so a knock blurs them as one buffer and leaves the HUD sharp.
  const layerGroups = useMemo<LayerGroup[]>(() => [{
    id: 'world',
    layers: ['backdrop-sky', 'backdrop-far', 'backdrop-mid', 'backdrop-near', 'scene'],
    effects: (): Effect[] => {
      // No passes between knocks, so the offscreen buffer is never allocated.
      return blurRadius.value > 0 ? blur({ radius: blurRadius.value }) : [];
    },
  }], [blurRadius]);

  // The debug layer's `draw` runs outside React, so the checkbox mirrors its
  // state into a ref rather than closing over `showBoxes` directly.
  const [showBoxes, setShowBoxes] = useState(false);
  const showBoxesRef = useRef(false);
  useEffect(() => {
    showBoxesRef.current = showBoxes;
  }, [showBoxes]);

  const frameMs = useRef(0);
  const [stats, setStats] = useState({ frame: 0, nodes: 0, writes: 0, voices: 0, steps: 0, spread: 0 });
  const writes = useRef(0);
  useVisiblePoll(() => setStats({ frame: frameMs.current, nodes: scene.nodes.size, writes: writes.current, ...soundStats() }), 200);

  useEffect(() => animator.keepAlive(), [animator]);

  const player = useMemo(() => createPlayerPose(animator, scene), [animator, scene]);
  useEffect(() => () => player.dispose(), [player]);

  // The animator's loop stops while the page is hidden and tells its ticks nothing of it, so a loop on the same
  // gate, never asked for a frame, hears the resume and rebases the frame clock, so the time away neither steps
  // the game nor reaches the frame readout.
  const timer = useRef<ReturnType<typeof createFrameTimer> | null>(null);
  useVisibleRaf(() => {}, { onResume: () => timer.current?.resumed() });

  useEffect(() => {
    const clock = createFrameTimer(performance.now());
    timer.current = clock;
    return animator.onTick(() => {
      const { step: frame, reading } = clock.frame(performance.now());
      if (reading !== null) frameMs.current = reading;

      const g = game.current;
      g.camera = followCamera(g.camera, g.player.body, dims.current, WORLD, frame);
      beginFrame(g);
      impact.step(frame);
      blurRadius.target = impact.value;
      blurRadius.step(frame);

      const simulating = frameWorld(g, frame, running, input, hooks.current);
      endFrame(g, simulating);
      if (g.outcome !== 'playing' && !ended.current) {
        ended.current = true;
        setPhase('over');
      }

      // A simulation step is not an edit, so it records nothing: one notify
      // and one repaint per frame, however many nodes moved.
      player.sync(g.anim);
      scene.untracked(() => syncScene(scene, g, POLE, player.read()));
      writes.current++;

      // The camera is the canvas view, so scene nodes and the parallax bands
      // all project through it. A shake nudges the view rather than the
      // camera, keeping the follow state clean.
      const v = cameraView(g.camera, dims.current);
      const shake = g.shake;
      canvas.current?.setView(shake > 0
        ? {
            ...v,
            x: v.x + Math.sin(g.clock * 53) * SHAKE_MAGNITUDE * (shake / SHAKE_DURATION),
            y: v.y + Math.cos(g.clock * 47) * SHAKE_MAGNITUDE * (shake / SHAKE_DURATION),
          }
        : v);
    });
  }, [animator, running, input, scene, player, hooks, beginFrame, endFrame, impact, blurRadius]);

  const layers = useMemo(() => {
    const sky: RenderLayer<unknown> = {
      id: 'backdrop-sky',
      label: 'Sky',
      space: 'screen',
      draw: (_d, _v, dims) => drawSky(dims),
    };
    const band = (name: 'far' | 'mid' | 'near', pan: number): RenderLayer<unknown> =>
      createParallaxLayer({
        id: `backdrop-${name}`,
        label: `Backdrop ${name}`,
        parallax: { pan: { x: pan, y: pan * 0.6 } },
        source: [backdropBand(name)],
      });

    const hud: RenderLayer<unknown> = {
      id: 'hud',
      label: 'HUD',
      space: 'screen',
      draw: (): DrawCommand[] => {
        const g = game.current;
        const style = { fontFamily: 'sans-serif', fontSize: 14 };
        const paint = { kind: 'solid' as const, color: COLORS.hud };
        return [
          textCommandFromRuns(12, 22, [{ text: `♥ ${Math.max(g.lives, 0)}`, fill: { paint: paint } }], style),
          textCommandFromRuns(72, 22, [{ text: `◆ ${g.score} / ${g.coins.length}`, fill: { paint: paint } }], style),
          textCommandFromRuns(190, 22, [{ text: `${g.elapsed.toFixed(1)}s`, fill: { paint: paint } }], style),
        ];
      },
    };

    // World space, since the camera is the canvas view: the boxes are drawn
    // where the bodies are and the view projects them.
    const debug: RenderLayer<unknown> = {
      id: 'debug',
      label: 'Collision boxes',
      draw: (): DrawCommand[] => {
        if (!showBoxesRef.current) return [];
        const g = game.current;
        const box = (x: number, y: number, w: number, h: number, color: string): DrawCommand => ({
          kind: 'path',
          path: rectPath(x - w / 2, y - h / 2, w, h),
          stroke: { width: 1 / CAM_SCALE, paint: { kind: 'solid', color } },
        });
        return [
          box(g.player.body.x, g.player.body.y, g.player.body.width, g.player.body.height, COLORS.debugPlayer),
          ...g.enemies.filter((e) => e.alive).map((e) => box(e.x, e.y, ENEMY_W, ENEMY_H, COLORS.debugEnemy)),
        ];
      },
    };

    const callouts: RenderLayer<unknown> = {
      id: 'callouts',
      label: 'Callouts',
      space: 'screen',
      draw: (_d, v, dims): DrawCommand[] => drawCallouts(game.current.callouts, v, dims, game.current.clock),
    };

    const ending: RenderLayer<unknown> = {
      id: 'ending',
      label: 'Ending',
      space: 'screen',
      draw: (_d, _v, dims): DrawCommand[] => {
        const g = game.current;
        return g.outcome === 'playing' ? [] : drawEnding(g.outcome, g.ended, dims);
      },
    };

    return { sky, far: band('far', 0.2), mid: band('mid', 0.45), near: band('near', 0.7), debug, hud, callouts, ending };
  }, []);

  /** Insert up to forty enemies mid-run (none over a pit or partly inside a wall) — the retained-tree counterpart to the load
   *  test's swarm, exercising node insertion rather than a longer array. */
  const swarm = () => {
    const g = game.current;
    const base = g.enemies.length;
    const extra = createEnemies(
      WORLD,
      // Forty distinct spots, half a walker apart: neighbours set off in opposite directions, so no two share a path.
      Array.from({ length: 40 }, (_, i) => ({
        x: g.player.body.x + i * (ENEMY_W / 2) - 180,
        y: g.player.body.y - 40,
      })),
    );
    g.enemies = [...g.enemies, ...extra];
    sound.swarm(extra);
    scene.untracked(() => {
      // Renumber each enemy, eye and all, past the ones already in the scene.
      for (const n of entityNodes([], extra)) {
        scene.add({ ...n, id: String(n.id).replace(/^enemy:(\d+)/, (_, k: string) => `enemy:${base + Number(k)}`) as typeof n.id });
      }
    });
  };

  // Starting or resuming from the toolbar hands the canvas focus, since the game reads keys only there.
  const toggleRun = () => {
    if (phase === 'running') {
      setPhase('paused');
      return;
    }
    if (phase === 'over') return;
    setPhase('running');
    stage.current?.querySelector('canvas')?.focus();
  };

  return (
    <div
      className="ckd-demo"
      onFocus={(e) => {
        // Focus starts a run that hasn't begun; it never overrides a pause.
        if ((e.target as HTMLElement).tagName === 'CANVAS' && phase === 'ready') setPhase('running');
      }}
    >
      <div className="ckd-toolbar">
        <Button variant="ghost" onClick={toggleRun} disabled={phase === 'over'}>
          {TOGGLE_LABEL[phase]}
        </Button>
        <Button onClick={sound.enableAudio} disabled={sound.audioState === 'running'}>
          {sound.audioState === 'running' ? 'audio on' : 'enable audio'}
        </Button>
        <Button onClick={sound.toggleMusic} pressed={sound.musicOn}>
          {sound.musicOn ? 'music off' : 'music on'}
        </Button>
        <Button onClick={onRestart}>restart</Button>
        <span className={`ckd-readout ${num.numeric}`}>zoom {CAM_SCALE}x</span>
      </div>
      <DemoStage width={W} height={H}>
        <div ref={stage} className={css.game}>
          <SceneCanvas
            className="ckd-canvas"
            scene={scene}
            selectable={false}
            features={[TEXT]}
            animator={animator}
            ref={canvas}
            onResize={(size) => { dims.current = size; }}
            defaultView={initialView}
            layerGroups={layerGroups}
            layers={{
              scene: { drawOne: defaultDrawOne, cull: true },
              sky: { layer: layers.sky, before: 'scene' },
              far: { layer: layers.far, before: 'scene' },
              mid: { layer: layers.mid, before: 'scene' },
              near: { layer: layers.near, before: 'scene' },
              debug: { layer: layers.debug, after: 'scene' },
              hud: { layer: layers.hud, after: 'debug' },
              callouts: { layer: layers.callouts, after: 'hud' },
              ending: { layer: layers.ending, after: 'callouts' },
              selectionOverlay: null,
            }}
          />
        </div>
      </DemoStage>
      <div className="ckd-toolbar">
        <Checkbox isSelected={showBoxes} onChange={setShowBoxes}>collision boxes</Checkbox>
        <Button onClick={swarm}>swarm +40</Button>
        <Stat label="frame" value={stats.frame.toFixed(1)} unit="ms" />
        <Stat label="nodes" value={stats.nodes} />
        <Stat label="frames committed" value={stats.writes} />
        <Stat label="voices" value={stats.voices} />
        <Stat label="footsteps" value={stats.steps} />
        <Stat label="steady-state jitter" value={stats.spread.toFixed(1)} unit="ms" />
      </div>
      <div className="ckd-hint">
        A platformer built as a load test for the animation timeline, the audio
        engine, and the scene graph: every tile, coin, enemy, and bone is a scene
        node, and the camera is the canvas view. Move with the left and right
        arrows, or with the keys where A and D sit on a US keyboard (Q and D on a
        French one). Jump with Space, the up arrow, or the key where W sits (Z on
        a French one).
      </div>
    </div>
  );
}

const TOGGLE_LABEL = {
  ready: 'click to start',
  running: 'click to pause',
  paused: 'click to resume',
  over: 'run over',
} as const;

function Stat({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <span className={`ckd-readout ${num.numeric}`}>
      {label} <span className={css.value}>{value}</span>{unit ? ` ${unit}` : ''}
    </span>
  );
}
