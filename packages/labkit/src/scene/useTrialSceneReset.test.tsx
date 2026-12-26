import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createScene, type Scene } from '@weasel-js/core';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { requireValue } from '../testing/require';
import { type SceneTrialState, useTrialScene } from './useTrialScene';
import { useTrialSceneReset } from './useTrialSceneReset';

type Pose = { x: number; y: number; width: number; height: number };
type State = SceneTrialState<unknown, 'main', Pose>;

const create = () => createScene<unknown, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
const BOX: Pose = { x: 0, y: 0, width: 10, height: 10 };

describe('useTrialSceneReset', () => {
  it('calls back on Reset, after the fresh scene has loaded', async () => {
    let live: Scene<unknown, 'main', Pose> | null = null;
    const seen: number[] = [];
    function Body({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      const scene = useTrialScene(ctx, create);
      live = scene;
      useTrialSceneReset(scene, () => seen.push(scene.nodes.size));
      return null;
    }
    const instrument = defineInstrument<State, Record<string, never>>({
      name: 'Scene',
      initialState: () => ({ scene: null }),
      undo: {},
      render: (ctx) => <Body ctx={ctx} />,
    });
    await renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
    act(() => {
      requireValue(live).add({
        kind: 'mark',
        layer: 'main',
        data: {},
        pose: { x: 0, y: 0, width: 10, height: 10 },
      });
    });
    expect(seen).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(seen).toEqual([0]);
  });

  it('saves an edit a Reset listener makes as an edit of the scene it reset to', async () => {
    let live: Scene<unknown, 'main', Pose> | null = null;
    let saved: State['scene'] = null;
    function Body({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      const scene = useTrialScene(ctx, create);
      live = scene;
      saved = ctx.state.scene;
      useTrialSceneReset(scene, () =>
        scene.add({ kind: 'mark', layer: 'main', data: {}, pose: BOX }),
      );
      return null;
    }
    const instrument = defineInstrument<State, Record<string, never>>({
      name: 'Scene',
      initialState: () => ({ scene: null }),
      undo: {},
      render: (ctx) => <Body ctx={ctx} />,
    });
    await renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
    act(() => {
      requireValue(live).add({ kind: 'mark', layer: 'main', data: {}, pose: BOX });
      requireValue(live).add({ kind: 'mark', layer: 'main', data: {}, pose: BOX });
    });
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    const scene = live as Scene<unknown, 'main', Pose> | null;
    expect(requireValue(scene).nodes.size).toBe(1);
    expect(requireValue(saved as State['scene']).nodes).toHaveLength(1);
  });

  it('selects what the factory selects on a Reset to a stored opening scene', async () => {
    const opening = create();
    const a = opening.add({ kind: 'mark', layer: 'main', data: {}, pose: BOX });
    const b = opening.add({ kind: 'mark', layer: 'main', data: {}, pose: BOX });
    const stored = opening.toJSON();
    const selecting = () => {
      const fresh = create();
      fresh.loadState(stored);
      fresh.setSelection([a]);
      return fresh;
    };
    let live: Scene<unknown, 'main', Pose> | null = null;
    function Body({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      live = useTrialScene(ctx, selecting);
      return null;
    }
    const instrument = defineInstrument<State, Record<string, never>>({
      name: 'Scene',
      initialState: () => ({ scene: stored }),
      undo: {},
      render: (ctx) => <Body ctx={ctx} />,
    });
    await renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
    act(() => requireValue(live).setSelection([b]));
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    const scene = live as Scene<unknown, 'main', Pose> | null;
    expect(requireValue(scene).getSelection()).toEqual([a]);
  });
});
