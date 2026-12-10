import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import { useRig } from './useRig';
import type { Rig } from './bindRig';
import { createHostedAnimator, type Skeleton } from '@weasel-js/animator';
import { linear } from '@weasel-js/geom';

const SKELETON: Skeleton = {
  joints: [{ name: 'root', parent: null, bind: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }],
};

describe('useRig', () => {
  it('keeps one rig across renders and drops its overrides on unmount', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const bindings = { root: id };
    const seen: Rig[] = [];
    function Probe() {
      seen.push(useRig({ scene, skeleton: SKELETON, bindings }));
      return null;
    }
    const { rerender, unmount } = render(<Probe />);
    rerender(<Probe />);
    expect(seen[0]).toBe(seen[seen.length - 1]);
    seen[0].pose({ root: { x: 5 } });
    expect(scene.overrides.has(id)).toBe(true);
    unmount();
    expect(scene.overrides.has(id)).toBe(false);
  });

  it('shows nothing more once unmounted, though an animation on its target runs on', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const bindings = { root: id };
    let now = 0;
    const host = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    const { animator } = host;
    const step = (ms: number) => { now += ms; host.tick(now); };
    let rig!: Rig;
    function Probe() {
      rig = useRig({ scene, skeleton: SKELETON, bindings });
      return null;
    }
    const { unmount } = render(<Probe />);
    animator.tween({ target: rig.target, to: { root: { x: 50 } }, ms: 100, easing: linear });
    step(0);
    step(50);
    expect(scene.overrides.has(id)).toBe(true);
    unmount();
    expect(scene.overrides.has(id)).toBe(false);
    step(25);
    expect(scene.overrides.has(id)).toBe(false);
  });

  it('keeps its target and the animation running on it through a rebind', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    let now = 0;
    const host = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    const step = (ms: number) => { now += ms; host.tick(now); };
    const rigs: Rig[] = [];
    function Probe({ bindings }: { bindings: Record<string, typeof id> }) {
      rigs.push(useRig({ scene, skeleton: SKELETON, bindings }));
      return null;
    }
    const { rerender } = render(<Probe bindings={{ root: id }} />);
    host.animator.tween({ target: rigs[0]!.target, to: { root: { x: 50 } }, ms: 100, easing: linear });
    step(0);
    step(50);
    rerender(<Probe bindings={{ root: id }} />);
    const rig = rigs[rigs.length - 1]!;
    expect(rig).not.toBe(rigs[0]);
    expect(rig.target).toBe(rigs[0]!.target);
    expect(rig.target.active).toBe(true);
    step(25);
    expect(scene.overrides.has(id)).toBe(true);
    expect(rig.target.read().root?.x).toBeCloseTo(37.5);
  });
});
