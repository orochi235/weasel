import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createEmitter } from '@weasel-js/registry';
import { type ClockHandle, createClock, createClockRegistry } from '@weasel-js/clock';
import { useClockLoop } from '@weasel-js/clock/react';
import { solid } from '@weasel-js/paint';
import { SceneCanvas, asNodeId, effectivePose, useScene } from '@weasel-js/core';
import { defineAction, type Action, type ImmediateParams } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { Dims, FeaturePreset, RectPose, RenderLayer, Scene } from '@weasel-js/core';
import {
  registerTexture,
  type DrawCommand, type ShaderProgramHandle, type ShaderUniform, type TextureHandle,
} from '@weasel-js/renderer';
import { clamp01 } from '@weasel-js/geom';
import weaselMarkUrl from '../assets/weasel-mark.png';
import { PLASMA_PROGRAM, RIPPLE_PROGRAM, RIPPLE_SECONDS, SHADERS, VORONOI_PROGRAM } from './customShaderPrograms';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import s from './CustomShaderDemo.module.css';
import { clampMove } from '@weasel-js/editing';
import { move, pick } from '@weasel-js/editing/presets';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    'shader.follow': Pick<ImmediateParams, 'world'>;
    'shader.press': Pick<ImmediateParams, 'world'>;
  }
}

const PANEL_W = 240;
const PANEL_H = 240;

interface Ripple { x: number; y: number; t: number; }

/** The ripples still spreading at `time`, newest last; the shader takes eight. */
function liveRipples(ripples: Ripple[], time: number): Ripple[] {
  return ripples.filter((r) => time - r.t < RIPPLE_SECONDS).slice(-8);
}

/** The weasel mark, loaded and registered once for every mount: a mount that
 *  starts while the image is still loading waits on the same load. */
interface MarkState { texture: TextureHandle | null; failed: boolean }
let mark: MarkState = { texture: null, failed: false };
let markLoading = false;
const markChanged = createEmitter();

function setMark(next: MarkState): void {
  mark = next;
  markChanged.emit();
}

/** Start loading the mark, unless it is loaded or loading; a failed load can start again. */
function loadWeaselMark(): void {
  if (mark.texture || markLoading) return;
  markLoading = true;
  if (mark.failed) setMark({ texture: null, failed: false });
  const img = new Image();
  img.onload = () => {
    markLoading = false;
    setMark({ texture: registerTexture(img), failed: false });
  };
  img.onerror = () => {
    markLoading = false;
    setMark({ texture: null, failed: true });
  };
  img.src = weaselMarkUrl;
}

function useWeaselMarkTexture(): MarkState {
  const state = useSyncExternalStore(markChanged.subscribe, () => mark, () => mark);
  useEffect(loadWeaselMark, []);
  return state;
}

type ShaderUniforms = Record<string, ShaderUniform>;

function Panel({
  title,
  program,
  clock,
  uniforms,
  onPointerMove,
  onPress,
  seeds,
  disabled,
  note,
}: {
  title: string;
  program: ShaderProgramHandle;
  clock: ClockHandle;
  /** Read at each paint, so a uniform that follows the clock costs no render. */
  uniforms: (seconds: number, size: Dims) => ShaderUniforms;
  onPointerMove?: (x: number, y: number) => void;
  onPress?: (x: number, y: number) => void;
  /** Handles drawn over the shader, which the `move` action drags. */
  seeds?: SeedScene;
  disabled?: boolean;
  /** Shown under the panel, as why it draws nothing. */
  note?: ReactNode;
}) {
  const uniformsRef = useLatest(uniforms);
  // A paused clock sends no frames, so a change to what the uniforms read asks for its own paint.
  const [uniformsChanged] = useState(() => createEmitter());
  useEffect(() => { uniformsChanged.emit(); }, [uniforms, uniformsChanged]);
  const sizeRef = useRef<Dims>({ width: PANEL_W, height: PANEL_H });

  const layer: RenderLayer<unknown> = useMemo(() => ({
    id: `shader-${title.toLowerCase()}`,
    label: title,
    subscribe: (repaint: () => void) => {
      const offFrame = clock.onFrame(repaint);
      const offUniforms = uniformsChanged.subscribe(repaint);
      return () => { offFrame(); offUniforms(); };
    },
    draw: (_data, _view, dims): DrawCommand[] => disabled ? [] : [{
      kind: 'shader',
      program,
      bounds: { x: 0, y: 0, width: dims.width, height: dims.height },
      uniforms: uniformsRef.current(secondsOf(clock), dims),
    }],
  }), [program, disabled, title, uniformsRef, clock, uniformsChanged]);

  // Press and hover route through ambient bindings: a bare canvas has no
  // active tool ahead of it to claim either.
  const onPressRef = useLatest(onPress);
  const onPointerMoveRef = useLatest(onPointerMove);
  const ambient = useMemo(() => {
    const follow: Action = defineAction({
      id: 'shader.follow',
      label: 'Follow the pointer over the shader panel',
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const world = params?.world;
          if (world) onPointerMoveRef.current?.(world.x / sizeRef.current.width, world.y / sizeRef.current.height);
        },
      },
    });
    const press: Action = defineAction({
      id: 'shader.press',
      label: 'Press the shader panel',
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const world = params?.world;
          if (world) onPressRef.current?.(world.x / sizeRef.current.width, world.y / sizeRef.current.height);
        },
      },
    });
    return [{
      id: 'press',
      eligibility: {},
      actions: [press, follow],
      bindings: [
        { spec: { kind: 'pointerDown' as const }, actionId: press.id },
        { spec: { kind: 'hover' as const }, actionId: follow.id },
      ],
    }];
  }, [onPressRef, onPointerMoveRef, sizeRef]);

  // Seeds stay on the panel, so one let go past an edge can still be picked.
  const seedTool = useMemo(() => ({
    move: { behaviors: [clampMove<RectPose>({ bounds: () => ({ x: 0, y: 0, ...sizeRef.current }) })] },
  }), []);
  const empty = useScene<never, 'default'>({ systemLayers: [{ id: 'default' }], initial: [] });
  const scene: SeedScene = seeds ?? empty;

  return (
    <div className={s.panel}>
      <strong className={s.title}>{title}</strong>
      <DemoStage width={PANEL_W} height={PANEL_H}>
        <SceneCanvas
          className="ckd-canvas"
          onResize={(size) => { sizeRef.current = size; }}
          scene={scene}
          shaders={SHADERS}
          features={seeds ? SEED_FEATURES : undefined}
          selectTool={seeds ? seedTool : undefined}
          ambient={seeds ? undefined : ambient}
          layers={{
            shader: { layer, before: 'scene' },
            selectionOverlay: null,
          }}
        />
      </DemoStage>
      {note}
    </div>
  );
}

type SeedScene = Scene<unknown, 'default', RectPose>;
const SEED_R = 6;
const SEED_FEATURES: FeaturePreset[] = [pick, move];

const SEED_DATA = { shape: 'ellipse', fill: { paint: solid('#fff') }, stroke: { paint: solid('#222'), width: 2 } };

/** Each seed's center as a fraction of the panel, where it is drawn: mid-drag included. */
function seedUniform(scene: SeedScene, size: Dims): number[] {
  return scene.renderOrderNodes().flatMap((node) => {
    const p = effectivePose(scene, node);
    return [clamp01((p.x + SEED_R) / size.width), clamp01((p.y + SEED_R) / size.height)];
  });
}

/** `?frozenTime=N` from the URL, in seconds, or null. */
function readFrozenTime(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('frozenTime');
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

const secondsOf = (clock: ClockHandle): number => clock.clock.elapsed / 1000;

export function CustomShaderDemo() {
  const frozen = useMemo(() => readFrozenTime(), []);
  // The shaders read the clock at paint; nothing here renders per frame.
  // `?frozenTime=N` holds it at N so a visual spec captures one known frame.
  const [clock] = useState(() => createClock({ rate: frozen === null ? 1 : 0, start: (frozen ?? 0) * 1000 }));
  const [registry] = useState(() => createClockRegistry());
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => registry.register('shaders', clock, () => root.current), [registry, clock]);
  useClockLoop(registry);
  const [mouse, setMouse] = useState<[number, number]>([0.5, 0.5]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const seeds = useScene<unknown, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: Array.from({ length: 6 }, (_, i) => ({
      id: asNodeId(`seed-${i}`),
      kind: 'mark' as const,
      layer: 'default' as const,
      pose: {
        x: (0.2 + 0.6 * (i / 5)) * PANEL_W - SEED_R,
        y: (0.5 + 0.25 * Math.sin(i * 1.3)) * PANEL_H - SEED_R,
        width: 2 * SEED_R,
        height: 2 * SEED_R,
      },
      data: SEED_DATA,
    })),
    subscribe: false,
  });
  const { texture: tex, failed: markFailed } = useWeaselMarkTexture();

  return (
    <div className={s.panels} ref={root}>
      <Panel
        title="Plasma"
        program={PLASMA_PROGRAM}
        clock={clock}
        uniforms={(time) => ({ u_time: time, u_mouse: mouse })}
        onPointerMove={(x, y) => setMouse([x, y])}
      />
      <Panel
        title="Ripple"
        program={RIPPLE_PROGRAM}
        clock={clock}
        uniforms={(time) => {
          const live = liveRipples(ripples, time);
          return {
            u_time: time,
            ...(tex ? { u_image: tex } : {}),
            u_ripples: live.flatMap((r) => [r.x, r.y, r.t]),
            u_rippleCount: live.length,
          };
        }}
        onPress={(x, y) => {
          const t = secondsOf(clock);
          setRipples((r) => [...liveRipples(r, t), { x, y, t }].slice(-8));
        }}
        disabled={!tex}
        note={markFailed && (
          <p role="alert" className={s.note}>
            The image did not load. <Button size="sm" onClick={loadWeaselMark}>Retry</Button>
          </p>
        )}
      />
      <Panel
        title="Voronoi"
        program={VORONOI_PROGRAM}
        clock={clock}
        uniforms={(time, size) => ({
          u_time: time,
          u_seeds: seedUniform(seeds, size),
          u_seedCount: seeds.nodes.size,
        })}
        seeds={seeds}
      />
    </div>
  );
}
