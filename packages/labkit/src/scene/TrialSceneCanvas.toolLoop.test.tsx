/** The trial's tool slot and the canvas's active tool settle, whatever each side is handed. */
import { act, renderHook, screen } from '@testing-library/react';
import { createScene, type ToolsApi } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { useEllipseTool } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { StrictMode, useEffect } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { TrialSceneCanvas } from './TrialSceneCanvas';
import { useSceneToolSlot } from './useSceneToolSlot';
import { type SceneTrialState, useTrialScene } from './useTrialScene';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

type Pose = { x: number; y: number; width: number; height: number };
type State = SceneTrialState<unknown, 'main', Pose>;
const create = () => createScene<unknown, 'main', Pose>({ systemLayers: [{ id: 'main' }] });

let live: { tools: ToolsApi | null; renders: number };

/** `pick` is written to the slot once as the trial mounts, or — with `everyRender` —
 *  from an effect that runs on every render, as one keyed on `setActiveTool` does. */
function Body({
  ctx,
  pick,
  everyRender,
}: {
  ctx: RenderContext<State, Record<string, never>>;
  pick: string;
  everyRender: boolean;
}) {
  const scene = useTrialScene(ctx, create);
  live.renders++;
  const ellipse = useEllipseTool();
  const latest = useLatest(ctx.trial.setActiveTool);
  const { setActiveTool } = ctx.trial;
  useEffect(() => {
    latest.current(pick);
  }, [latest, pick]);
  useEffect(() => {
    if (everyRender) setActiveTool(pick);
  }, [everyRender, setActiveTool, pick]);
  return (
    <TrialSceneCanvas
      features={[presets.draw]}
      defaultTools={[]}
      tools={{ ellipse }}
      scene={scene}
      trial={ctx.trial}
      onToolsCreated={(tools) => {
        live.tools = tools;
      }}
    />
  );
}

const instrument = (pick: string, everyRender = false) =>
  defineInstrument<State, Record<string, never>>({
    name: 'Scene',
    initialState: () => ({ scene: null }),
    tools: {
      tools: [
        { id: 'select', label: 'Select', icon: icon('editing:select') },
        { id: 'ellipse', label: 'Ellipse', icon: icon('editing:rect') },
      ],
    },
    render: (ctx) => <Body ctx={ctx} pick={pick} everyRender={everyRender} />,
  });

async function mount(pick: string, everyRender = false) {
  live = { tools: null, renders: 0 };
  await renderSettled(
    <StrictMode>
      <Lab instruments={[instrument(pick, everyRender)]} />
    </StrictMode>,
    { wrapper: withIcons },
  );
  const settled = live.renders;
  await act(async () => {});
  expect(live.renders).toBe(settled);
}

describe('<TrialSceneCanvas> tool slot', () => {
  it('settles on a tool the instrument picks while the canvas is still reporting its first', async () => {
    await mount('ellipse');
    expect(live.tools?.active).toBe('ellipse');
    expect(screen.getByRole('button', { name: 'Ellipse' })).toHaveAttribute('aria-current', 'true');
  });

  it('settles when the slot is handed the tool it already holds on every render', async () => {
    await mount('ellipse', true);
    expect(live.tools?.active).toBe('ellipse');
  });

  it('settles when the slot names a tool the canvas has not registered', async () => {
    await mount('nowhere');
    expect(live.tools?.active).toBe('select');
  });
});

describe('useSceneToolSlot after a request', () => {
  it('writes nothing back from a canvas that has not yet reached the tool it was asked for', () => {
    let live = 'select';
    const setActive = (id: string) => {
      live = id;
    };
    const report = (active: string) =>
      ({
        active,
        activeNow: () => live,
        registry: { select: {}, pen: {}, ellipse: {} },
        setActive,
      }) as unknown as ToolsApi;
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    result.current(report('select'));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    // A report from before the request, naming a tool that is neither side's now.
    result.current(report('ellipse'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
    result.current(report('pen'));
    setActive('ellipse');
    result.current(report('ellipse'));
    expect(slot.setActiveTool).toHaveBeenCalledWith('ellipse');
  });
});
