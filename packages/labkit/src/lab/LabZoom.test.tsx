import { act, fireEvent, screen, within } from '@testing-library/react';
import type { Tool } from '@weasel-js/core';
import { isApplePlatform } from '@weasel-js/gestures';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import type { ActionsRegistry } from '@weasel-js/routing';
import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  useActionsRegistry,
  useGestureDispatcher,
} from '@weasel-js/routing/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactNode, useEffect } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const staged = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Staged',
  initialState: () => ({}),
  render: () => <div data-testid="art" />,
  stage: {
    size: { width: 240, height: 160 },
    initialView: { zoom: 1, pan: { x: 0, y: 0 } },
    maxZoom: 1.5,
  },
});

const plain = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <div data-testid="plain" />,
});

let lab: LabContextValue | null = null;
function Capture({ children }: { children?: ReactNode }) {
  return (
    <LabContext.Consumer>
      {(value) => {
        lab = value;
        return children ?? null;
      }}
    </LabContext.Consumer>
  );
}

const zoomBar = () => within(screen.getByRole('toolbar', { name: 'Zoom' }));
const readout = () => zoomBar().getByRole('button', { name: /^Zoom \d+%|^Zoom unavailable/ });
const press = (name: string) =>
  act(async () => {
    fireEvent.click(zoomBar().getByRole('button', { name }));
  });

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
async function key(k: string): Promise<boolean> {
  let prevented = false;
  await act(async () => {
    prevented = !fireEvent.keyDown(document.body, { key: k, ...MOD });
  });
  return prevented;
}

const NO_TOOLS: ReadonlyMap<string, Tool> = new Map();

function Bound({ run }: { run: () => void }) {
  const registry = useActionsRegistry() as ActionsRegistry;
  useEffect(
    () =>
      registry.register({
        id: 'story.zoom',
        label: 'Story zoom',
        defaultBinding: { kind: 'key', key: '=', mods: { mod: true } },
        invoker: { timing: 'immediate', run: () => run() },
      }),
    [registry, run],
  );
  useGestureDispatcher({
    canvasRef: { current: null },
    actions: registry,
    entriesById: NO_TOOLS,
    channels: { contextMenu: false, ingest: false },
  });
  return null;
}

/** A story's own dispatcher, binding Mod+= the way a `<SceneCanvas>` with keyboard zoom does. */
function StoryZoomKey({ run }: { run: () => void }) {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <Bound run={run} />
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

function stageZoom(container: HTMLElement, index = 0): number {
  const el = container.querySelectorAll<HTMLElement>('.lk-stage__content')[index];
  if (!el) throw new Error('no stage content');
  return Number(el.style.getPropertyValue('--lk-stage-zoom'));
}

describe("the lab header's zoom controls", () => {
  it('step the focused trial through its camera and read its zoom back', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    expect(readout()).toHaveTextContent('100%');
    await press('Zoom in');
    expect(stageZoom(container)).toBeCloseTo(1.25);
    expect(readout()).toHaveTextContent('125%');
    await press('Zoom out');
    expect(stageZoom(container)).toBeCloseTo(1);
    await press('Zoom out');
    expect(readout()).toHaveTextContent('80%');
  });

  it('reset to actual size from the readout', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    await press('Zoom out');
    await press('Zoom out');
    await act(async () => {
      fireEvent.click(readout());
    });
    expect(stageZoom(container)).toBe(1);
    expect(readout()).toHaveTextContent('100%');
  });

  it("stop at the camera's own limit, and say so", async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    await press('Zoom in');
    await press('Zoom in');
    expect(stageZoom(container)).toBe(1.5);
    expect(zoomBar().getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    expect(zoomBar().getByRole('button', { name: 'Zoom out' })).toBeEnabled();
    // The action answers as the button does, so View → Zoom in is disabled and its key passes on.
    expect(await key('=')).toBe(false);
    expect(await key('-')).toBe(true);
  });

  it('answer Mod+=, Mod+- and Mod+0, claiming the key from the browser', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    expect(await key('=')).toBe(true);
    expect(stageZoom(container)).toBeCloseTo(1.25);
    await key('-');
    await key('-');
    expect(stageZoom(container)).toBeCloseTo(0.8);
    await key('0');
    expect(stageZoom(container)).toBe(1);
  });

  it('are gone with the header, and leave their keys to the browser', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} header={false} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('toolbar', { name: 'Zoom' })).toBeNull();
    expect(container.querySelector('header')).toBeNull();
    expect(await key('=')).toBe(false);
    expect(stageZoom(container)).toBe(1);
  });

  it('go inert over a trial with no camera, and leave its keys to the browser', async () => {
    await renderSettled(<Lab instruments={[plain]} />, {
      wrapper: withIcons,
    });
    for (const name of ['Zoom out', 'Zoom in']) {
      expect(zoomBar().getByRole('button', { name })).toBeDisabled();
    }
    expect(readout()).toBeDisabled();
    expect(readout()).toHaveTextContent('–');
    expect(await key('=')).toBe(false);
  });

  it("take the key ahead of a story's own binding in a trial with a camera", async () => {
    const story = vi.fn();
    const zooming = defineInstrument<Record<string, never>, Record<string, never>>({
      ...staged,
      name: 'Zooming',
      render: () => <StoryZoomKey run={story} />,
    });
    const { container } = await renderSettled(<Lab instruments={[zooming]} />, {
      wrapper: withIcons,
    });
    await key('=');
    expect(stageZoom(container)).toBeCloseTo(1.25);
    expect(story).not.toHaveBeenCalled();
  });

  it("leave the key to a story's own binding in a trial with no camera", async () => {
    const story = vi.fn();
    const zooming = defineInstrument<Record<string, never>, Record<string, never>>({
      ...plain,
      name: 'ZoomingPlain',
      render: () => <StoryZoomKey run={story} />,
    });
    await renderSettled(<Lab instruments={[zooming]} />, {
      wrapper: withIcons,
    });
    await key('=');
    expect(story).toHaveBeenCalledTimes(1);
  });

  it('follow the focus from trial to trial', async () => {
    const { container } = await renderSettled(
      <Lab instruments={[staged, plain]} opening={['Staged']}>
        <Capture />
      </Lab>,
      { wrapper: withIcons },
    );
    await act(async () => lab?.addTrial('Staged'));
    await act(async () => lab?.addTrial('Plain'));
    const [first, second, third] = lab?.trials.map((t) => t.id) ?? [];
    expect(zoomBar().getByRole('button', { name: 'Zoom in' })).toBeDisabled();

    await act(async () => lab?.focusTrial(second ?? ''));
    await press('Zoom out');
    expect(stageZoom(container, 1)).toBeCloseTo(0.8);
    expect(stageZoom(container, 0)).toBe(1);
    expect(readout()).toHaveTextContent('80%');

    await act(async () => lab?.focusTrial(first ?? ''));
    expect(readout()).toHaveTextContent('100%');
    await key('=');
    expect(stageZoom(container, 0)).toBeCloseTo(1.25);
    expect(stageZoom(container, 1)).toBeCloseTo(0.8);

    await act(async () => lab?.focusTrial(third ?? ''));
    expect(readout()).toBeDisabled();
  });

  it('are left out when the lab says so', async () => {
    await renderSettled(<Lab instruments={[staged]} zoom={false} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('toolbar', { name: 'Zoom' })).toBeNull();
  });

  it("follow the focused camera's limits when they change and its view does not", async () => {
    let max = 1.5;
    const moving = defineInstrument<{ n: number }, Record<string, never>>({
      name: 'Moving',
      initialState: () => ({ n: 0 }),
      render: ({ state, setState }) => (
        <button type="button" onClick={() => setState((s) => ({ n: s.n + 1 }))}>
          Bump {state.n}
        </button>
      ),
      stage: {
        size: { width: 240, height: 160 },
        initialView: { zoom: 1, pan: { x: 0, y: 0 } },
        get maxZoom() {
          return max;
        },
      },
    });
    const { container } = await renderSettled(<Lab instruments={[moving]} />, {
      wrapper: withIcons,
    });
    await press('Zoom in');
    await press('Zoom in');
    expect(stageZoom(container)).toBe(1.5);
    expect(zoomBar().getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    max = 4;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Bump/ }));
    });
    expect(stageZoom(container)).toBe(1.5);
    expect(zoomBar().getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(await key('=')).toBe(true);
    expect(stageZoom(container)).toBeGreaterThan(1.5);
  });

  it('offer no reset to actual size on a camera that cannot reach it', async () => {
    for (const [minZoom, maxZoom] of [
      [2, 2],
      [2, 4],
    ] as const) {
      const fixed = defineInstrument<Record<string, never>, Record<string, never>>({
        name: `Fixed ${minZoom}-${maxZoom}`,
        initialState: () => ({}),
        render: () => <div data-testid="art" />,
        stage: {
          size: { width: 240, height: 160 },
          initialView: { zoom: 2, pan: { x: 0, y: 0 } },
          minZoom,
          maxZoom,
        },
      });
      const { container, unmount } = await renderSettled(<Lab instruments={[fixed]} />, {
        wrapper: withIcons,
      });
      const shown = zoomBar().getByRole('button', { name: /^Zoom 200%/ });
      expect(shown).toHaveTextContent('200%');
      expect(shown).toBeDisabled();
      expect(shown).toHaveAccessibleName('Zoom 200%');
      expect(await key('0')).toBe(false);
      expect(stageZoom(container)).toBe(2);
      unmount();
    }
  });

  it('keep the reset at 100% on an ordinary camera', async () => {
    await renderSettled(<Lab instruments={[staged]} />, { wrapper: withIcons });
    expect(readout()).toBeEnabled();
    expect(readout()).toHaveAccessibleName('Zoom 100% — reset to actual size');
  });

  it('answer a trigger with no params as the zoom in it runs', async () => {
    const grabbed: { registry?: ActionsRegistry } = {};
    function Grab() {
      grabbed.registry = useActionsRegistry() as ActionsRegistry;
      return null;
    }
    const { container } = await renderSettled(
      <Lab instruments={[staged]}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    const registry = grabbed.registry as ActionsRegistry;
    let ran = false;
    const trigger = (params?: object) =>
      act(async () => {
        ran = params
          ? registry.trigger('lab.zoom', params as { kind: 'in' })
          : registry.trigger('lab.zoom');
      });
    await trigger();
    expect(ran).toBe(true);
    expect(stageZoom(container)).toBeCloseTo(1.25);
    // A kind core's zoom has and this one does not offer, as a caller outside the schema could send.
    await trigger({ kind: 'fit' });
    expect(ran).toBe(false);
    expect(stageZoom(container)).toBeCloseTo(1.25);
    // Params naming no kind zoom in, as core runs them.
    await trigger({});
    expect(stageZoom(container)).toBe(1.5);
    await trigger();
    expect(ran).toBe(false);
    expect(stageZoom(container)).toBe(1.5);
  });
});
