import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  asNodeId,
  createScene,
  type Scene,
  type SceneCanvasApi,
  type ToolsApi,
} from '@weasel-js/core';
import * as presets from '@weasel-js/editing/presets';
import { key } from '@weasel-js/gestures';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { TrialSceneCanvas } from './TrialSceneCanvas';
import { type SceneTrialState, useTrialScene } from './useTrialScene';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

type Pose = { x: number; y: number; width: number; height: number };
type State = SceneTrialState<{ kind: 'rect' }, 'main', Pose>;

const create = () =>
  createScene<{ kind: 'rect' }, 'main', Pose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      {
        kind: 'mark',
        layer: 'main',
        data: { kind: 'rect' },
        pose: { x: 0, y: 0, width: 10, height: 10 },
      },
    ],
  });

let live: { scene: Scene<{ kind: 'rect' }, 'main', Pose>; tools: ToolsApi | null };

function Body({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
  const scene = useTrialScene(ctx, create);
  live.scene = scene;
  return (
    <TrialSceneCanvas
      features={[presets.draw]}
      defaultTools={['rect']}
      scene={scene}
      trial={ctx.trial}
      onToolsCreated={(tools) => {
        live.tools = tools;
      }}
    />
  );
}

const instrument = defineInstrument<State, Record<string, never>>({
  name: 'Scene',
  initialState: () => ({ scene: null }),
  undo: {},
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
    ],
  },
  render: (ctx) => <Body ctx={ctx} />,
});

async function mount(which = instrument) {
  live = { scene: null as never, tools: null };
  return renderSettled(<Lab instruments={[which]} />, {
    wrapper: withIcons,
  });
}

const addOne = () =>
  act(() => {
    live.scene.add({
      kind: 'mark',
      layer: 'main',
      data: { kind: 'rect' },
      pose: { x: 20, y: 0, width: 10, height: 10 },
    });
  });

const modZ = () =>
  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }),
    );
  });

describe('<TrialSceneCanvas>', () => {
  it("names its canvas after the trial's title, which is what devtools lists it by", async () => {
    await mount();
    expect(document.querySelector('canvas[aria-label="Scene"]')).not.toBeNull();
  });

  it("steps the scene's history from the trial's Undo and Redo", async () => {
    await mount();
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo).toBeDisabled();
    addOne();
    expect(live.scene.nodes.size).toBe(2);
    expect(undo).not.toBeDisabled();
    await userEvent.click(undo);
    expect(live.scene.nodes.size).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(live.scene.nodes.size).toBe(2);
  });

  it('undoes one step per Mod+Z with the canvas holding the keys as well', async () => {
    const { container } = await mount();
    giveKeys(container.querySelector('.lk-trial-scene canvas'));
    addOne();
    addOne();
    modZ();
    expect(live.scene.nodes.size).toBe(2);
  });

  it("leaves Mod+Z to the scene's own keys when the instrument declares undo: false", async () => {
    const { container } = await mount({ ...instrument, undo: false });
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    giveKeys(container.querySelector('.lk-trial-scene canvas'));
    addOne();
    modZ();
    expect(live.scene.nodes.size).toBe(1);
  });

  it("is the trial's camera, so the lab's zoom reads and drives the scene's view", async () => {
    await mount();
    const zoomBar = within(screen.getByRole('toolbar', { name: 'Zoom' }));
    expect(zoomBar.getByRole('button', { name: /^Zoom 100%/ })).toBeEnabled();
    await userEvent.click(zoomBar.getByRole('button', { name: 'Zoom in' }));
    expect(zoomBar.queryByRole('button', { name: /^Zoom 100%/ })).toBeNull();
    await userEvent.click(zoomBar.getByRole('button', { name: /^Zoom \d+%/ }));
    expect(zoomBar.getByRole('button', { name: /^Zoom 100%/ })).toBeEnabled();
  });

  it("gives the trial's own viewport the zoom controls and a scale bar, with no camera declared", async () => {
    await mount();
    const viewport = document.querySelector('.lk-viewport-controls') as HTMLElement | null;
    if (!viewport) throw new Error('no viewport controls');
    expect(within(viewport).getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
    expect(document.querySelector('.lk-scale-bar')).toBeInTheDocument();
  });

  it("keeps the trial's tool slot and the canvas's active tool one value", async () => {
    await mount();
    expect(live.tools?.active).toBe('select');
    await userEvent.click(screen.getByRole('button', { name: 'Rectangle' }));
    expect(live.tools?.active).toBe('rect');
    act(() => live.tools?.setActive('select'));
    expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Rectangle' })).not.toHaveAttribute('aria-current');
  });

  it('loads the scene a fresh trial opens on when Reset clears the state', async () => {
    await mount();
    const scene = live.scene;
    addOne();
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(live.scene).toBe(scene);
    expect(live.scene.nodes.size).toBe(1);
  });

  it('opens a Reset on the selection the fresh scene holds', async () => {
    const seeded = () => {
      const scene = create();
      scene.setSelection([...scene.roots]);
      return scene;
    };
    function Seeded({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      const scene = useTrialScene(ctx, seeded);
      live.scene = scene;
      return <TrialSceneCanvas features={[presets.draw]} scene={scene} trial={ctx.trial} />;
    }
    await mount({ ...instrument, render: (ctx) => <Seeded ctx={ctx} /> });
    const [seed] = live.scene.roots;
    expect(live.scene.getSelection()).toEqual([seed]);
    addOne();
    act(() => live.scene.setSelection(live.scene.roots.slice(1)));
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(live.scene.nodes.size).toBe(1);
    expect(live.scene.getSelection()).toEqual(live.scene.roots);
  });

  it('keeps a selection the fresh scene does not set, on nodes a Reset brings back', async () => {
    const fixed = () =>
      createScene<{ kind: 'rect' }, 'main', Pose>({
        systemLayers: [{ id: 'main' }],
        initial: [
          {
            id: asNodeId('box'),
            kind: 'mark',
            layer: 'main',
            data: { kind: 'rect' },
            pose: { x: 0, y: 0, width: 10, height: 10 },
          },
        ],
      });
    function Fixed({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      const scene = useTrialScene(ctx, fixed);
      live.scene = scene;
      return <TrialSceneCanvas features={[presets.draw]} scene={scene} trial={ctx.trial} />;
    }
    await mount({ ...instrument, render: (ctx) => <Fixed ctx={ctx} /> });
    // Selected from outside the scene, as `useSelection({ initial })` does.
    act(() => live.scene.setSelection([asNodeId('box')]));
    addOne();
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(live.scene.nodes.size).toBe(1);
    expect(live.scene.getSelection()).toEqual([asNodeId('box')]);
  });
});

describe('<TrialSceneCanvas> tool keys', () => {
  function Rebound({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
    const scene = useTrialScene(ctx, create);
    return (
      <TrialSceneCanvas
        features={[presets.draw]}
        defaultTools={['rect']}
        scene={scene}
        trial={ctx.trial}
        bindingOverrides={{ 'tool.activate.rect': key('Q') }}
      />
    );
  }
  const rebound = defineInstrument<State, Record<string, never>>({
    ...instrument,
    tools: {
      tools: [
        { id: 'select', label: 'Select', icon: icon('editing:select') },
        // A stale declaration: the scene's binding, not this, is what the rail shows.
        { id: 'rect', label: 'Rectangle', icon: icon('editing:rect'), shortcut: { key: 'X' } },
        { id: 'note', label: 'Note', icon: icon('editing:select'), shortcut: { key: 'Y' } },
      ],
    },
    render: (ctx) => <Rebound ctx={ctx} />,
  });

  it('shows each tool the scene holds with the key the scene binds it to, a rebound one included', async () => {
    await mount(rebound);
    const rail = within(screen.getByRole('toolbar', { name: 'Tools' }));
    expect(rail.getByRole('button', { name: 'Select' })).toHaveTextContent(/^SelectV$/);
    expect(rail.getByRole('button', { name: 'Rectangle' })).toHaveTextContent(/^RectangleQ$/);
    expect(rail.getByRole('button', { name: 'Note' })).toHaveTextContent(/^NoteY$/);
  });
});

describe('<TrialSceneCanvas> with settings', () => {
  const withSettings = defineInstrument({
    name: 'Scene',
    config: f.schema({ grid: f.boolean(true) }),
    initialState: (): State => ({ scene: null }),
    render: (ctx) => <Body ctx={ctx as never} />,
  });

  it("puts a settings change on the scene's history, in order with the scene's edits", async () => {
    await mount(withSettings as never);
    const grid = () => screen.getByLabelText('Grid');
    addOne();
    act(() => grid().click());
    addOne();
    expect(live.scene.nodes.size).toBe(3);
    const undo = screen.getByRole('button', { name: 'Undo' });
    await userEvent.click(undo);
    expect(live.scene.nodes.size).toBe(2);
    expect(grid()).not.toBeChecked();
    await userEvent.click(undo);
    expect(grid()).toBeChecked();
    expect(live.scene.nodes.size).toBe(2);
    await userEvent.click(undo);
    expect(live.scene.nodes.size).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(grid()).not.toBeChecked();
  });
});

describe('<TrialSceneCanvas> ref', () => {
  it('runs the cleanup a callback ref returned as it unmounts, in place of a null call', async () => {
    const cleanup = vi.fn();
    const ref = vi.fn((_api: SceneCanvasApi | null) => cleanup);
    const reffed = defineInstrument<State, Record<string, never>>({
      name: 'Scene',
      initialState: () => ({ scene: null }),
      render: (ctx) => <Reffed ctx={ctx} />,
    });
    function Reffed({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
      const scene = useTrialScene(ctx, create);
      return <TrialSceneCanvas ref={ref} scene={scene} trial={ctx.trial} />;
    }
    const { unmount } = await mount(reffed);
    expect(ref).toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(ref.mock.calls.length);
    expect(ref).not.toHaveBeenCalledWith(null);
  });
});
