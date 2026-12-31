import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  asNodeId,
  createScene,
  type PathEditHost,
  type PathEditOpening,
  type SceneCanvasApi,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import * as presets from '@weasel-js/editing/presets';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { type ComponentProps, useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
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

const BOX = asNodeId('box');
const OTHER = asNodeId('other');

const create = () => {
  const scene = createScene<{ kind: 'rect' }, 'main', Pose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      {
        id: BOX,
        kind: 'mark',
        layer: 'main',
        data: { kind: 'rect' },
        pose: { x: 0, y: 0, width: 10, height: 10 },
      },
      {
        id: OTHER,
        kind: 'mark',
        layer: 'main',
        data: { kind: 'rect' },
        pose: { x: 40, y: 0, width: 10, height: 10 },
      },
    ],
  });
  scene.setSelection([BOX]);
  return scene;
};

/** A host that records the open path and its anchors, so a test reads what the canvas set. */
function recordingHost() {
  let id: string | null = null;
  let anchors: ReadonlySet<number> = new Set();
  const setAnchors = (next: ReadonlySet<number>) => {
    anchors = next;
  };
  const host: PathEditHost = {
    editingId: () => id,
    setEditingId: (next) => {
      id = next;
    },
    selectedAnchors: () => anchors,
    setSelectedAnchors: setAnchors,
  };
  return { host, setAnchors, open: () => id, anchors: () => [...anchors] };
}

let live: ReturnType<typeof create>;
let canvas: SceneCanvasApi | null = null;
let reopen: (opening: PathEditOpening | undefined) => void = () => {};

type Camera = Pick<
  ComponentProps<typeof TrialSceneCanvas>,
  'defaultView' | 'view' | 'onViewChange'
>;

async function mount(host: PathEditHost, first: PathEditOpening | undefined, camera: Camera = {}) {
  function Body({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
    const scene = useTrialScene(ctx, create);
    const [opening, setOpening] = useState(first);
    reopen = setOpening;
    live = scene;
    return (
      <TrialSceneCanvas
        features={[presets.draw]}
        scene={scene}
        trial={ctx.trial}
        pathEdit={host}
        defaultPathEdit={opening}
        ref={(api) => {
          canvas = api;
        }}
        {...(camera as object)}
      />
    );
  }
  const instrument = defineInstrument<State, Record<string, never>>({
    name: 'Scene',
    initialState: () => ({ scene: null }),
    undo: {},
    render: (ctx) => <Body ctx={ctx} />,
  });
  return renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
}

/** An edit, so the trial has something to Reset, then the Reset. */
async function editAndReset() {
  act(() => {
    live.add({
      kind: 'mark',
      layer: 'main',
      data: { kind: 'rect' },
      pose: { x: 20, y: 0, width: 10, height: 10 },
    });
  });
  await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
}

describe('<TrialSceneCanvas> on Reset', () => {
  it('reopens the path it opened on, with its anchors, after the open path closed', async () => {
    const rec = recordingHost();
    await mount(rec.host, { id: BOX, anchors: [1] });
    expect(rec.open()).toBe(BOX);
    act(() => {
      rec.host.setEditingId(null);
      rec.setAnchors(new Set());
    });
    await editAndReset();
    expect(rec.open()).toBe(BOX);
    expect(rec.anchors()).toEqual([1]);
  });

  it('reopens the path it opened on when nothing edited the scene before the Reset', async () => {
    const rec = recordingHost();
    await mount(rec.host, { id: BOX, anchors: [1] });
    act(() => {
      rec.host.setEditingId(null);
      rec.setAnchors(new Set());
    });
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(rec.open()).toBe(BOX);
    expect(rec.anchors()).toEqual([1]);
  });

  // A host that opens a path itself, such as a mode machine, owns it past a Reset.
  it('leaves the open path alone when it opened on none', async () => {
    const rec = recordingHost();
    await mount(rec.host, undefined);
    act(() => {
      rec.host.setEditingId(BOX);
      rec.setAnchors(new Set([0, 2]));
    });
    await editAndReset();
    expect(rec.open()).toBe(BOX);
    expect(rec.anchors()).toEqual([0, 2]);
  });

  it('reopens the path it opened on, not a later default', async () => {
    const rec = recordingHost();
    await mount(rec.host, { id: BOX, anchors: [1] });
    act(() => reopen({ id: OTHER, anchors: [0] }));
    act(() => rec.host.setEditingId(null));
    await editAndReset();
    expect(rec.open()).toBe(BOX);
  });

  const MOVED: View = { x: 120, y: -40, scale: { x: 2, y: 2 } };

  it.each([
    ['no default view', undefined],
    ['a default view', { x: 10, y: 20, scale: { x: 0.5, y: 0.5 } }],
  ] as const)(
    'returns a camera it owns to the view it opened on, with the scene never edited (%s)',
    async (_, defaultView) => {
      await mount(recordingHost().host, undefined, defaultView ? { defaultView } : {});
      const api = () => canvas as SceneCanvasApi;
      const opened = api().getView();
      act(() => api().setView(MOVED));
      expect(api().getView()).toEqual(MOVED);
      await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
      expect(api().getView()).toEqual(opened);
    },
  );

  it('returns the camera on a Reset after an edit', async () => {
    await mount(recordingHost().host, undefined);
    const api = () => canvas as SceneCanvasApi;
    const opened = api().getView();
    act(() => api().setView(MOVED));
    await editAndReset();
    expect(api().getView()).toEqual(opened);
  });

  it('leaves a controlled camera to its host', async () => {
    const onViewChange = vi.fn();
    const view: View = { x: 3, y: 4, scale: { x: 1, y: 1 } };
    await mount(recordingHost().host, undefined, { view, onViewChange });
    onViewChange.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(onViewChange).not.toHaveBeenCalled();
  });
});
