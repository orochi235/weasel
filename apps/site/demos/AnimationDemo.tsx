import { useEffect, useMemo, useRef, useState } from 'react';
import { asNodeId, easeInOutSine, momentum, SceneCanvas, WeaselProvider, useAnimatedReflow, useScene } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import type { Dims, PoseTransitionSeat, RectPose } from '@weasel-js/core';
import type { Animator } from '@weasel-js/animator';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Button } from '@weasel-js/ui/components/Button';
import styles from './AnimationDemo.module.css';
import { AnimatorWatch } from './animation/AnimatorWatch';
import { FlickSnapPanel } from './animation/FlickSnapPanel';
import { updateCardEffect, usePruneCardEffects, type CardEffect } from './animation/cardEffects';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { move, pick } from '@weasel-js/editing/presets';
import { maxOf } from '@weasel-js/geom';

interface Card extends RectPose { id: string; color: string }

const W = 600, H = 400;
const TAN = '#d4c4a8';
export const INITIAL: Card[] = [
  { id: 'a', x: 100, y: 100, width: 80, height: 60, color: TAN },
  { id: 'b', x: 220, y: 100, width: 80, height: 60, color: '#c4d4a8' },
  { id: 'c', x: 340, y: 100, width: 80, height: 60, color: '#a8c4d4' },
];

/** The size of a card "add card" makes. */
const ADDED = { width: 60, height: 60 };

/** Where a flung card's top-left may come to rest in a `size` canvas: momentum
 *  clamps only that corner, so the rect is shrunk by the largest card the demo
 *  makes, and every card stays whole on the canvas. */
export function flingBounds(size: Dims) {
  const cards = [...INITIAL, ADDED];
  const width = maxOf(cards, (c) => c.width);
  const height = maxOf(cards, (c) => c.height);
  return { x: 0, y: 0, width: size.width - width, height: size.height - height };
}

/** A card collapsed to a point at its center: where one grows from and shrinks into. */
const toCenter = (p: Card): Card => ({ ...p, x: p.x + p.width / 2, y: p.y + p.height / 2, width: 0, height: 0 });

export function AnimationCards({ animator }: { animator: Animator }) {
  const scene = useScene<Card>({ items: INITIAL });
  const selection = useSelection({ scene, mode: 'multiple' });
  const nextId = useRef(1);
  const [size, setSize] = useState<Dims>({ width: W, height: H });

  // Read by drawOne and written by the breathing loop and the stagger fade: `<SceneCanvas animator>`
  // repaints on the animator's frames, so neither renders React.
  const effects = useRef(new Map<string, CardEffect>());
  usePruneCardEffects(scene, effects);

  const [timeScale, setTimeScaleState] = useState(1);
  const [paused, setPausedState] = useState(false);

  const onTimeScale = (s: number) => {
    setTimeScaleState(s);
    animator.setTimeScale(s);
  };
  const onTogglePause = () => {
    if (paused) { animator.resume(); setPausedState(false); }
    else { animator.pause(); setPausedState(true); }
  };

  // A pose the scene is handed — a button's setPose, an undo or redo — glides
  // there on screen, a card the scene adds grows from its center, and one it
  // removes shrinks into it, fading. The document takes each write at once;
  // only what is shown travels.
  const glide = useAnimatedReflow(scene, animator, { ms: 250, label: 'glide' });
  const poseTransition = useMemo<PoseTransitionSeat<Card> | null>(
    () => glide && { transition: glide, enter: toCenter, exit: toCenter },
    [glide],
  );

  const coast = useMemo(() => momentum<Card>({ animator, bounds: flingBounds(size) }), [animator, size]);

  const insertCard = (card: Card) => {
    scene.add({ id: asNodeId(card.id), kind: 'mark', layer: 'default', pose: card, data: card });
  };

  const tweenTo = (id: string, x: number, y: number) => {
    const node = scene.get(asNodeId(id));
    if (node) scene.setPose(node.id, { ...node.pose, x, y });
  };

  const removeSelected = () => {
    const ids = selection.current;
    scene.batch('Remove', () => ids.forEach((id) => scene.remove(id)));
  };

  const addCard = () => {
    const id = `n${nextId.current++}`;
    insertCard({ id, x: 200 + Math.random() * 100, y: 250, ...ADDED, color: TAN });
  };

  // Loop handles are not registered by id with the animator, so the effect cancels its own.
  const selectedIds = selection.current;
  const breathingFocus = selectedIds.length === 1 ? selectedIds[0] : null;
  useEffect(() => {
    if (!breathingFocus) return;
    const id: string = breathingFocus;
    const effectsMap = effects.current;
    if (!effectsMap.has(id)) effectsMap.set(id, { scale: 1, alpha: 1 });
    const handle = animator.tweenLoop<number>({
      from: 1,
      to: 1.06,
      ms: 800,
      direction: 'alternate',
      easing: easeInOutSine,
      label: 'breathe',
      onTick: (v) => updateCardEffect(effectsMap, id, (e) => {
        e.scale = v;
        e.alpha = 0.85 + (v - 1) * 2.5;
      }),
    });
    return () => {
      handle.cancel();
      effectsMap.delete(id);
      // No animation frame is due to repaint the card at rest, so ask for one.
      scene.overrides.commit();
    };
  }, [breathingFocus, animator, scene]);

  const addBatch = () => {
    const newIds: string[] = [];
    for (let i = 0; i < 5; i++) {
      const id = `n${nextId.current++}`;
      newIds.push(id);
      // Seed alpha at 0.3 so the stagger has somewhere to start from.
      effects.current.set(id, { scale: 1, alpha: 0.3 });
    }
    scene.batch('Add 5', () => newIds.forEach((id, i) =>
      insertCard({ id, x: 60 + i * 100, y: 320, width: 60, height: 50, color: TAN })));
    animator.stagger(newIds, 50).tween<number>({
      from: 0.3,
      to: 1,
      ms: 300,
      onTick: (v, id) => updateCardEffect(effects.current, id, (e) => { e.alpha = v; }),
    });
  };

  return (
    <div className={styles.demo}>
      <div className="ckd-toolbar">
        <Button onClick={() => tweenTo('a', 400, 200)}>Tween A → (400, 200)</Button>
        <Button onClick={() => tweenTo('b', 100, 300)}>Tween B → (100, 300)</Button>
        <Button onClick={addCard}>Add card</Button>
        <Button onClick={addBatch}>Add 5 (staggered fade-in)</Button>
        <Button onClick={removeSelected} disabled={selection.current.length === 0}>Remove selected</Button>
        <Button onClick={() => scene.undo()} disabled={!scene.canUndo()}>Undo</Button>
        <Button onClick={() => scene.redo()} disabled={!scene.canRedo()}>Redo</Button>
      </div>
      <div className="ckd-toolbar">
        <Button onClick={onTogglePause}>{paused ? 'Resume' : 'Pause'} animations</Button>
        <Field orientation="row" className="ckd-field" label="time-scale" output={<span className={styles.scale}>{timeScale.toFixed(2)}×</span>}>
          <InlineRange
            min={0}
            max={2}
            step={0.05}
            value={timeScale}
            onChange={(e) => onTimeScale(Number(e.target.value))}
          />
        </Field>
        <span className="ckd-toolbar-note">Select one card to see the breathing pulse.</span>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas"
          features={[pick, move]}
          onResize={setSize}
          scene={scene}
          selection={selection}
          selectTool={{ move: { behaviors: [coast] } }}
          poseTransition={poseTransition}
          animator={animator}
          layers={{
            scene: {
              drawOne: (node, pose): DrawCommand[] => {
                const { scale, alpha } = effects.current.get(node.id) ?? { scale: 1, alpha: 1 };
                const width = pose.width * scale;
                const height = pose.height * scale;
                return [{
                  kind: 'path',
                  path: { kind: 'rect', x: pose.x + (pose.width - width) / 2, y: pose.y + (pose.height - height) / 2, width, height },
                  fill: { paint: { color: node.data.color, opacity: alpha } },
                }];
              },
            },
          }}
        />
      </DemoStage>
    </div>
  );
}

export function AnimationDemo() {
  const animator = useAnimator();
  return (
    <div className={styles.demo}>
      <WeaselProvider isolate><AnimationCards animator={animator} /></WeaselProvider>
      <AnimatorWatch animator={animator} />
      <span className="ckd-toolbar-note">
        Flick the block: it coasts, then springs into the nearest grid cell.
      </span>
      <FlickSnapPanel animator={animator} />
    </div>
  );
}
