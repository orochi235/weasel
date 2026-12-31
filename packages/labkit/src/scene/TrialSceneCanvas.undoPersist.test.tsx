/**
 * A trial whose instrument keeps its own history saves it in the trial's
 * record, beside its marks', so Undo takes back the same steps in the same
 * order after a reload.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createHistory, createScene, type Scene } from '@weasel-js/core';
import { createAddGuideOp, type Guide, type GuideStore } from '@weasel-js/guides';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createMemoryAdapter } from '@weasel-js/storage';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useAnnotations } from '../annotations/controls/AnnotationsContext';
import type { AnnotationsApi } from '../annotations/types';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { InstrumentList, RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { labPrefix } from '../state/labRecords';
import { type TrialHistorySource, useTrialHistory } from '../trial/trialHistory';
import { TrialSceneCanvas } from './TrialSceneCanvas';
import { type SceneTrialState, useTrialScene } from './useTrialScene';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

type Pose = { x: number; y: number; width: number; height: number };
type State = SceneTrialState<{ kind: 'rect' }, 'main', Pose>;
type Config = { grid: boolean };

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

let scene: Scene<{ kind: 'rect' }, 'main', Pose> | null = null;
let marks: AnnotationsApi | null = null;

function Body({ ctx }: { ctx: RenderContext<State, Config> }) {
  const live = useTrialScene(ctx, create);
  scene = live;
  marks = useAnnotations();
  return <TrialSceneCanvas scene={live} trial={ctx.trial} />;
}

const TARGET = { id: 'pane', ref: { current: null }, content: { width: 200, height: 100 } };

const drawing = defineInstrument<State, Config>({
  name: 'Drawing',
  config: f.schema({ grid: f.boolean(true).label('Show grid') }),
  initialState: () => ({ scene: null }),
  undo: {},
  annotations: { targets: () => [TARGET] },
  render: (ctx) => <Body ctx={ctx} />,
});

/** A history that cannot be saved, as a consumer's own might be. */
function Unsaved() {
  const [source] = useState((): TrialHistorySource => {
    const h = createHistory(null);
    return {
      canUndo: () => h.canUndo(),
      canRedo: () => h.canRedo(),
      undo: () => h.undo(),
      redo: () => h.redo(),
      subscribe: (listener) => h.subscribe(listener),
      record: (op, label) => h.recordEntry([op], label),
    };
  });
  useTrialHistory(source);
  return null;
}

const unsaved = defineInstrument<Record<string, never>, Config>({
  name: 'Unsaved',
  config: f.schema({ grid: f.boolean(true).label('Show grid') }),
  initialState: () => ({}),
  undo: {},
  render: () => <Unsaved />,
});

const KEY = 'scene-undo-persist-test';

async function mount(backing: Map<string, unknown>, which: InstrumentList[number] = drawing) {
  scene = null;
  marks = null;
  return renderSettled(
    <Lab instruments={[which]} storage={createMemoryAdapter(backing)} storageKey={KEY} />,
    { wrapper: withIcons },
  );
}

function stored(backing: Map<string, unknown>): Record<string, unknown> | undefined {
  const prefix = `${labPrefix(KEY)}trial:`;
  return [...backing].find(([key]) => key.startsWith(prefix))?.[1] as
    | Record<string, unknown>
    | undefined;
}

const grid = () => screen.getByRole('checkbox', { name: 'Show grid' });
const press = (name: 'Undo' | 'Redo') => fireEvent.click(screen.getByRole('button', { name }));
const undoButton = () => screen.getByRole('button', { name: 'Undo' });
const nodes = () => scene?.nodes.size ?? -1;
const marked = () => marks?.query().length ?? -1;

describe('a scene trial reloaded', () => {
  it('takes back the mark, then the setting, then the scene edit, in the order they were made', async () => {
    const backing = new Map<string, unknown>();
    const first = await mount(backing);
    act(() => {
      scene?.add({
        kind: 'mark',
        layer: 'main',
        data: { kind: 'rect' },
        pose: { x: 20, y: 20, width: 10, height: 10 },
      });
    });
    fireEvent.click(grid());
    act(() => {
      marks?.add({
        target: 'pane',
        kind: 'rect',
        frac: { x: 0.2, y: 0.3, width: 0.1, height: 0.1 },
      });
    });
    expect(nodes()).toBe(2);
    expect(grid()).not.toBeChecked();
    expect(marked()).toBe(1);
    first.unmount();
    await waitFor(() => expect(stored(backing)?.annotations).toBeDefined());
    expect(stored(backing)?.undo).toHaveProperty('own');

    await mount(backing);
    await waitFor(() => expect(marked()).toBe(1));
    expect(nodes()).toBe(2);
    expect(grid()).not.toBeChecked();
    await waitFor(() => expect(undoButton()).toBeEnabled());
    press('Undo');
    expect(marked()).toBe(0);
    expect(grid()).not.toBeChecked();
    press('Undo');
    expect(grid()).toBeChecked();
    expect(nodes()).toBe(2);
    press('Undo');
    expect(nodes()).toBe(1);
    press('Redo');
    expect(nodes()).toBe(2);
    press('Redo');
    expect(grid()).not.toBeChecked();
    press('Redo');
    expect(marked()).toBe(1);
  });
});

/** A guide store of a canvas's own, as `useGuides` keeps one. */
function guideStore(): GuideStore {
  let guides: Guide[] = [];
  return {
    getGuides: () => guides,
    addGuide: (g) => {
      guides = [...guides.filter((h) => h.id !== g.id), g];
    },
    removeGuide: (id) => {
      guides = guides.filter((g) => g.id !== id);
    },
  };
}

describe('a scene trial reloaded after a guide was placed', () => {
  it('keeps the scene edits made before and after it, and no step for the guide', async () => {
    const backing = new Map<string, unknown>();
    const add = (x: number) =>
      act(() => {
        scene?.add({
          kind: 'mark',
          layer: 'main',
          data: { kind: 'rect' },
          pose: { x, y: 20, width: 10, height: 10 },
        });
      });
    const first = await mount(backing);
    add(20);
    // What rulers of the canvas's own commit (`@weasel-js/guides`), past the trial's guides.
    const op = createAddGuideOp(guideStore(), { id: 'g', axis: 'x', offset: 5 });
    act(() => scene?.applyBatch([op], 'Add Guide', null));
    add(40);
    expect(scene?.historyEntries()).toHaveLength(3);
    first.unmount();
    await waitFor(() => expect(stored(backing)?.undo).toHaveProperty('own'));

    await mount(backing);
    await waitFor(() => expect(undoButton()).toBeEnabled());
    expect(nodes()).toBe(3);
    press('Undo');
    expect(nodes()).toBe(2);
    press('Undo');
    expect(nodes()).toBe(1);
    expect(undoButton()).toBeDisabled();
  });
});

describe('a scene trial open in two tabs', () => {
  it('keeps the undo that comes with each scene the other tab saves, in both', async () => {
    const backing = new Map<string, unknown>();
    const seed = await mount(backing);
    seed.unmount();
    await waitFor(() => expect(stored(backing)).toBeDefined());

    const a = await mount(backing);
    const sceneA = scene;
    const b = await mount(backing);
    const sceneB = scene;
    const undoIn = (tab: typeof a) => within(tab.container).getByRole('button', { name: 'Undo' });
    for (const n of [2, 3]) {
      act(() => {
        sceneA?.add({
          kind: 'mark',
          layer: 'main',
          data: { kind: 'rect' },
          pose: { x: 20 * n, y: 20, width: 10, height: 10 },
        });
      });
      await waitFor(() => expect(sceneB?.nodes.size).toBe(n), { timeout: 3000 });
      await waitFor(() => expect(undoIn(b)).toBeEnabled());
    }
    // Long enough for a write of B's to come back to A.
    await act(() => new Promise((done) => setTimeout(done, 600)));
    expect(sceneA?.historyEntries()).toHaveLength(2);
    expect(sceneB?.historyEntries()).toHaveLength(2);
    expect(undoIn(a)).toBeEnabled();
    fireEvent.click(undoIn(b));
    expect(sceneB?.nodes.size).toBe(2);
  });
});

describe('an instrument history that cannot be saved', () => {
  it('starts empty after a reload, and still takes the steps made after it', async () => {
    const backing = new Map<string, unknown>();
    const first = await mount(backing, unsaved);
    fireEvent.click(grid());
    first.unmount();
    await waitFor(() => expect(stored(backing)?.config).toEqual({ grid: false }));
    expect(stored(backing)).not.toHaveProperty('undo');

    await mount(backing, unsaved);
    expect(undoButton()).toBeDisabled();
    fireEvent.click(grid());
    expect(grid()).toBeChecked();
    press('Undo');
    expect(grid()).not.toBeChecked();
  });
});
