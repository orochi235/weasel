import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Action } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useEffect, useRef } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
// The lab loads its loupe lazily; loaded here, the first test doesn't time a cold import against findBy's 1 s.
import '../loupe/lens/LabLoupe';
import { LensRegion } from '../loupe/regions/LensRegion';
import { LensRegionsContext, useLensRegion } from '../loupe/regions/lensRegionContext';
import type { LensRegions } from '../loupe/regions/lensRegions';
import type { LensSource } from '../loupe/sources/lensSource';
import { useTrialOrbit } from './useTrialOrbit';

const realGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  // jsdom has no elementsFromPoint to spy on until one is defined.
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realGetContext;
});
afterEach(() => vi.restoreAllMocks());

const plain = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <p>the content</p>,
});

const red: LensSource<unknown> = {
  kind: 'live',
  produces: 'dom',
  label: () => 'Red',
  status: () => true,
  subscribe: () => () => {},
  sample: () => '#ff0000',
  attach: () => ({ update: () => {}, detach: () => {} }),
};
const RED_SOURCES = { live: red };

function RedRegion() {
  const ref = useRef<HTMLDivElement | null>(null);
  useLensRegion(ref, RED_SOURCES);
  return <div ref={ref} className="lk-test-red" />;
}

const painted = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Painted',
  initialState: () => ({}),
  render: () => <RedRegion />,
});

const loupeButton = () => screen.findByRole('button', { name: 'Loupe' });
const lensCount = () => document.querySelectorAll('.lk-lens-interior').length;

describe('the trial toolbar’s Loupe toggle', () => {
  it('shows in every trial while the lab’s loupe is mounted, off at first', async () => {
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    expect(await loupeButton()).toHaveAttribute('aria-pressed', 'false');
    expect(lensCount()).toBe(0);
  });

  it('is absent from a lab that mounts no loupe', async () => {
    await renderSettled(<Lab instruments={[plain]} loupe={false} />, { wrapper: withIcons });
    expect(screen.queryByRole('button', { name: 'Loupe' })).toBeNull();
  });

  it('drops out of a trial that suppresses it', async () => {
    await renderSettled(<Lab instruments={[plain]} suppress={['loupe']} />, {
      wrapper: withIcons,
    });
    await waitFor(() => expect(document.querySelector('.lk-lab-loupe')).not.toBeNull());
    expect(screen.queryByRole('button', { name: 'Loupe' })).toBeNull();
  });

  it('latches one Glass lens on, and closes it when turned off', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    const toggle = await loupeButton();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(lensCount()).toBe(1));
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(lensCount()).toBe(0));
  });

  it('latches a Glass lens, whose body follows the pointer over the trial', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    await user.click(await loupeButton());
    const lens = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.lk-lens-interior');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    // Glass: the reticle rides under the body, so it has no hit box of its own as a Pinned one does.
    expect(document.querySelector('.lk-lens-hit[data-role="lens-reticle"]')).toBeNull();
    const at = () => [
      lens.style.getPropertyValue('--lk-lens-x'),
      lens.style.getPropertyValue('--lk-lens-y'),
    ];
    const before = at();
    const text = screen.getByText('the content');
    await act(async () => {
      fireEvent.pointerMove(text, { clientX: 300, clientY: 200 });
    });
    // Under Glass the body is what follows; under Follow it would stay and the reticle move.
    await waitFor(() => expect(at()).not.toEqual(before));
    const moved = at();
    await act(async () => {
      fireEvent.pointerMove(text, { clientX: 120, clientY: 80 });
    });
    await waitFor(() => expect(at()).not.toEqual(moved));
  });

  it('gives the latched lens’s body no hit box, so it never covers the toggle that turns it off', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    await user.click(await loupeButton());
    await waitFor(() => expect(lensCount()).toBe(1));
    expect(document.querySelector('.lk-lens-hit')).toBeNull();
  });

  it('turns off when the latched lens is undone away', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    const toggle = await loupeButton();
    await user.click(toggle);
    await waitFor(() => expect(lensCount()).toBe(1));
    // Shift+L closes the current lens inside the Loupe keymap.
    await user.keyboard('{Alt>}l{/Alt}{Shift>}L{/Shift}');
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'));
    expect(lensCount()).toBe(0);
  });
});

const written = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Written',
  initialState: () => ({}),
  render: () => (
    <LensRegion render={({ view }) => <p data-testid="lens-body">zoom {view.zoom}</p>}>
      <p data-testid="body">the content</p>
    </LensRegion>
  ),
});

describe('what the toggle’s lens shows', () => {
  it('a canvas stack through the source the stack declared', async () => {
    const user = userEvent.setup();
    let regions: LensRegions<unknown> | null = null;
    const stacked = defineInstrument<Record<string, never>, Record<string, never>>({
      name: 'Stacked',
      initialState: () => ({}),
      render: () => (
        <LensRegionsContext.Consumer>
          {(r) => {
            regions = r;
            return null;
          }}
        </LensRegionsContext.Consumer>
      ),
      canvas: { layers: [{ id: 'main', draw: () => undefined }] },
    });
    const { container } = await renderSettled(<Lab instruments={[stacked]} />, {
      wrapper: withIcons,
    });
    const stack = container.querySelector<HTMLElement>('.lk-canvas-stack') as HTMLElement;
    const declared = (regions as LensRegions<unknown> | null)?.regionOf(stack)?.sources.live;
    if (!declared) throw new Error('the stack declared no Live source');
    const attach = vi.spyOn(declared, 'attach');
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([stack, document.body]);
    await user.click(await loupeButton());
    await waitFor(() => expect(attach).toHaveBeenCalled());
  });

  it('a DOM region drawn again at the lens’s factor, its own body undisturbed', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[written]} />, { wrapper: withIcons });
    const region = document.querySelector('.lk-lens-region') as HTMLElement;
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([region, document.body]);
    await user.click(await loupeButton());
    // The trial opens at zoom 1 and a lab lens at factor 4.
    const shown = await screen.findByTestId('lens-body');
    expect(shown).toHaveTextContent('zoom 4');
    expect(document.querySelector('.lk-lens-interior')).toContainElement(shown);
    expect(screen.getByTestId('body')).toBeInTheDocument();
  });
});

/** A press and release at one point: the click a dispatcher hears. */
function clickAt(el: Element, altKey = false): void {
  const at = { button: 0, pointerId: 1, clientX: 20, clientY: 20, altKey };
  fireEvent.pointerDown(el, at);
  fireEvent.pointerUp(el, at);
  fireEvent.click(el, at);
}

const tapped = vi.fn();
const TAP: Action = {
  id: 'test.tap',
  label: 'Tap',
  // Alt-only, so it outranks the camera's own plain tap.
  defaultBinding: [
    { spec: { kind: 'click', mods: { alt: true } }, opts: { id: 'test.tap.click' } },
  ],
  invoker: { timing: 'immediate', run: () => tapped() },
};

/** Binds a click on the camera around it, as an instrument's own interaction would. */
function TapBinding() {
  const registry = useActionsRegistry();
  useEffect(() => registry?.register(TAP), [registry]);
  return null;
}

const drawn = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Drawn',
  initialState: () => ({}),
  render: () => (
    <>
      <TapBinding />
      <RedRegion />
    </>
  ),
  canvas: { layers: [{ id: 'main', draw: () => undefined }] },
});

function OrbitBody() {
  const orbit = useTrialOrbit();
  return (
    <div className="lk-test-pane" ref={orbit?.viewportRef}>
      <TapBinding />
      <RedRegion />
    </div>
  );
}

const orbited = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Orbited',
  initialState: () => ({}),
  orbit: { initialView: { distance: 20, pitch: 0.4 } },
  render: () => <OrbitBody />,
});

describe('the trial’s eyedropper', () => {
  afterEach(() => tapped.mockClear());

  it('picks the color the region under a click on the body shows', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[painted]} />, { wrapper: withIcons });
    await user.click(await screen.findByRole('button', { name: 'Eyedropper' }));
    const region = document.querySelector('.lk-test-red') as HTMLElement;
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([region, document.body]);
    await act(async () => clickAt(region));
    expect(screen.getByRole('button', { name: '#ff0000' })).toBeInTheDocument();
  });

  it('takes a click in a camera from the instrument’s own binding, and picks', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[drawn]} />, { wrapper: withIcons });
    const region = (await waitFor(() => {
      const el = document.querySelector('.lk-canvas-stack .lk-test-red');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    const stack = document.querySelector('.lk-canvas-stack') as HTMLElement;
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([region, stack, document.body]);
    await act(async () => clickAt(stack, true));
    expect(tapped).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Eyedropper' }));
    await act(async () => clickAt(stack, true));
    expect(tapped).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '#ff0000' })).toBeInTheDocument();
  });

  it('takes a click in an orbit camera from the instrument’s own binding, and picks', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[orbited]} />, { wrapper: withIcons });
    const pane = (await waitFor(() => {
      const el = document.querySelector('.lk-test-pane');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    const region = pane.querySelector('.lk-test-red') as HTMLElement;
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([region, pane, document.body]);
    await act(async () => clickAt(pane, true));
    expect(tapped).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Eyedropper' }));
    await act(async () => clickAt(pane, true));
    expect(tapped).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '#ff0000' })).toBeInTheDocument();
  });

  it('picks nothing over plain DOM, where the copy it shows has no color to give', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    await user.click(await screen.findByRole('button', { name: 'Eyedropper' }));
    const text = screen.getByText('the content');
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([text, document.body]);
    await act(async () => clickAt(text));
    expect(screen.getByRole('button', { name: 'No color picked' })).toBeInTheDocument();
  });
});

describe('the lab loupe and the trial camera', () => {
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  // A layer draws only into a context, so this case hands the canvases a 2D one that records nothing.
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = vi.fn(function (this: HTMLCanvasElement) {
      return {
        canvas: this,
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        setTransform: vi.fn(),
        clearRect: vi.fn(),
        translate: vi.fn(),
        scale: vi.fn(),
        drawImage: vi.fn(),
      };
    }) as never;
  });
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  });

  it('leave the wheel to the camera while no lens is up', async () => {
    const zooms: number[] = [];
    const zoomed = defineInstrument<Record<string, never>, Record<string, never>>({
      name: 'Zoomed',
      initialState: () => ({}),
      render: () => null,
      canvas: {
        layers: [
          {
            id: 'main',
            draw: (_ctx, { zoom }) => {
              zooms.push(zoom);
            },
          },
        ],
      },
    });
    const { container } = await renderSettled(<Lab instruments={[zoomed]} />, {
      wrapper: withIcons,
    });
    await waitFor(() => expect(document.querySelector('.lk-lab-loupe')).not.toBeNull());
    const stack = container.querySelector('.lk-canvas-stack') as HTMLElement;
    await act(async () => {
      await frame();
    });
    await act(async () => {
      stack.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: -300,
          clientX: 50,
          clientY: 50,
          bubbles: true,
          cancelable: true,
        }),
      );
      await frame();
    });
    expect(zooms.at(-1)).toBeGreaterThan(1);
  });
});
