import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { makeMatchMedia } from '@weasel-js/core/testing/matchMedia';
import type { Action } from '@weasel-js/routing';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { StrictMode, useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
import type {
  LensSource,
  LensSourceRequest,
  LensSourceStatus,
  LensSources,
} from '../sources/lensSource';
import { LensChrome } from './LensChrome';
import { LensSlot } from './LensSlot';
import {
  LENS_DEFAULTS,
  LENS_REST_MS,
  type LensIds,
  type LensSettings,
  type LoupePoint,
} from './lensTypes';

const IDS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;
const SIZE = { width: 160, height: 160 };

function fakeSource(
  kind: 'live' | 'pixels',
  over: { status?: LensSourceStatus; label?: (r: LensSourceRequest<string>) => string } = {},
) {
  const update = vi.fn();
  const detach = vi.fn();
  let status: LensSourceStatus = over.status ?? true;
  const listeners = new Set<() => void>();
  const attach = vi.fn((_slot: HTMLElement, _r: LensSourceRequest<string>) => ({
    update,
    detach,
  }));
  const source: LensSource<string> = {
    kind,
    ...(kind === 'pixels'
      ? { produces: 'pixels', capture: async () => ({ reason: 'no test capture' }) }
      : { produces: 'dom' }),
    label: over.label ?? (() => (kind === 'live' ? 'Live' : 'Pixels')),
    status: () => status,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    attach,
  };
  return {
    source,
    attach,
    update,
    detach,
    setStatus(next: LensSourceStatus) {
      status = next;
      for (const l of listeners) l();
    },
  };
}

function settings(patch: Partial<LensSettings<string>> = {}): LensSettings<string> {
  return { ...LENS_DEFAULTS, ...patch };
}

function Both(props: {
  settings: LensSettings<string>;
  sources: LensSources<string>;
  reticle?: LoupePoint;
  hostReadouts?: boolean;
}) {
  const shared = {
    lens: IDS,
    settings: props.settings,
    sources: props.sources,
    reticle: props.reticle ?? { x: 10, y: 20 },
    size: SIZE,
    slotScale: { x: 1, y: 1 },
    describe: (c: string) => `vs ${c}`,
  };
  return (
    <>
      <div data-testid="slot">
        <LensSlot {...shared} />
      </div>
      <div data-testid="chrome">
        <LensChrome {...shared} hostReadouts={props.hostReadouts ?? true} />
      </div>
    </>
  );
}

const chrome = () => screen.getByTestId('chrome');
const slot = () => screen.getByTestId('slot');

describe('LensSlot and LensChrome', () => {
  it('names the source it shows', () => {
    const live = fakeSource('live');
    render(<Both settings={settings()} sources={{ live: live.source }} />);
    expect(chrome().textContent).toContain('Live');
    expect(live.attach).toHaveBeenCalledTimes(1);
  });

  it('falls back to Live and says why when Pixels is unavailable', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels', { status: 'install playwright' });
    render(
      <Both
        settings={settings({ source: 'pixels' })}
        sources={{ live: live.source, pixels: pixels.source }}
      />,
    );
    expect(chrome().textContent).toContain('Live');
    expect(slot().textContent).toContain('Pixels unavailable: install playwright');
    expect(live.attach).toHaveBeenCalledTimes(1);
    expect(pixels.attach).not.toHaveBeenCalled();
  });

  it('switches to Pixels when it becomes available', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels', { status: 'install playwright' });
    render(
      <Both
        settings={settings({ source: 'pixels' })}
        sources={{ live: live.source, pixels: pixels.source }}
      />,
    );
    act(() => pixels.setStatus(true));
    expect(pixels.attach).toHaveBeenCalledTimes(1);
    expect(live.detach).toHaveBeenCalledTimes(1);
    expect(slot().textContent).not.toContain('unavailable');
  });

  it('shows the reason and attaches nothing when no source is available', () => {
    render(<Both settings={settings({ source: 'pixels' })} sources={{}} />);
    expect(slot().textContent).toContain('Pixels unavailable: not provided');
  });

  it('attaches one pixels source per DPR side by side', () => {
    const pixels = fakeSource('pixels', { label: (r) => `Pixels ${r.dpr}×` });
    render(
      <Both
        settings={settings({ source: 'pixels', dprs: [1, 2] })}
        sources={{ pixels: pixels.source }}
      />,
    );
    expect(pixels.attach).toHaveBeenCalledTimes(2);
    expect(pixels.attach.mock.calls.map(([, r]) => r.dpr)).toEqual([1, 2]);
    expect(pixels.attach.mock.calls.map(([, r]) => r.size.width)).toEqual([80, 80]);
    const cells = pixels.attach.mock.calls.map(([el]) => el);
    expect(cells[0]).not.toBe(cells[1]);
    expect(chrome().textContent).toContain('Pixels 1×');
    expect(chrome().textContent).toContain('Pixels 2×');
  });

  it('re-sends the request, not a re-attach, when the reticle moves', () => {
    const live = fakeSource('live');
    const { rerender } = render(<Both settings={settings()} sources={{ live: live.source }} />);
    expect(live.update).not.toHaveBeenCalled();
    rerender(
      <Both settings={settings()} sources={{ live: live.source }} reticle={{ x: 40, y: 50 }} />,
    );
    expect(live.update).toHaveBeenCalled();
    expect(live.update.mock.lastCall?.[0].reticle).toEqual({ x: 40, y: 50 });
    expect(live.attach).toHaveBeenCalledTimes(1);
    expect(live.detach).not.toHaveBeenCalled();
  });

  it('sends the next update to a source swapped in for one of the same kind', () => {
    const first = fakeSource('live');
    const second = fakeSource('live');
    const { rerender } = render(<Both settings={settings()} sources={{ live: first.source }} />);
    rerender(<Both settings={settings()} sources={{ live: second.source }} />);
    expect(first.detach).toHaveBeenCalledTimes(1);
    expect(second.attach).toHaveBeenCalledTimes(1);
    expect(second.update).not.toHaveBeenCalled();
    rerender(
      <Both settings={settings()} sources={{ live: second.source }} reticle={{ x: 40, y: 50 }} />,
    );
    expect(second.update).toHaveBeenCalledTimes(1);
    expect(second.update.mock.lastCall?.[0].reticle).toEqual({ x: 40, y: 50 });
  });

  it('detaches on unmount', () => {
    const live = fakeSource('live');
    const { unmount } = render(<Both settings={settings()} sources={{ live: live.source }} />);
    unmount();
    expect(live.detach).toHaveBeenCalledTimes(1);
  });

  it('names the comparison beside the source', () => {
    const live = fakeSource('live');
    render(<Both settings={settings({ compare: 'dark' })} sources={{ live: live.source }} />);
    expect(chrome().textContent).toContain('vs dark');
  });

  it('triggers the source actions through the registry', () => {
    const live = fakeSource('live');
    const ran = vi.fn();
    function Spy() {
      const registry = useActionsRegistry();
      useEffect(
        () =>
          registry?.register({
            id: 'loupe.source.pixels',
            label: 'Source: pixels',
            invoker: { timing: 'immediate', run: ran },
          } satisfies Action),
        [registry],
      );
      return null;
    }
    render(
      <ActionsProvider>
        <Spy />
        <Both settings={settings()} sources={{ live: live.source }} />
      </ActionsProvider>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Pixels' }));
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it('offers a Token toggle that triggers loupe.readout.token and shows whether it is on', () => {
    const live = fakeSource('live');
    const ran = vi.fn();
    function Spy() {
      const registry = useActionsRegistry();
      useEffect(
        () =>
          registry?.register({
            id: 'loupe.readout.token',
            label: 'Readout: token',
            invoker: { timing: 'immediate', run: ran },
          } satisfies Action),
        [registry],
      );
      return null;
    }
    render(
      <ActionsProvider>
        <Spy />
        <Both settings={settings({ readouts: ['token'] })} sources={{ live: live.source }} />
      </ActionsProvider>,
    );
    const token = screen.getByRole('button', { name: 'Token' });
    expect(token.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(token);
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it('leaves out the Token and Contrast toggles when the host draws neither, and the grid without Pixels', () => {
    const live = fakeSource('live');
    render(<Both settings={settings()} sources={{ live: live.source }} hostReadouts={false} />);
    expect(within(chrome()).queryByRole('group', { name: 'Readouts' })).toBeNull();
    expect(within(chrome()).queryByRole('button', { name: 'Token' })).toBeNull();
  });

  it('keeps a readout that is on in the chrome, so it can be turned off', () => {
    const live = fakeSource('live');
    render(
      <Both
        settings={settings({ readouts: ['contrast'] })}
        sources={{ live: live.source }}
        hostReadouts={false}
      />,
    );
    expect(within(chrome()).getByRole('button', { name: 'Contrast' })).toBeTruthy();
    expect(within(chrome()).queryByRole('button', { name: 'Token' })).toBeNull();
  });

  it('solos a readout on Alt-click by firing the toggle of every readout it moves, once each', () => {
    const live = fakeSource('live');
    const ran: string[] = [];
    function Spy() {
      const registry = useActionsRegistry();
      useEffect(() => {
        const offs = ['token', 'contrast', 'grid'].map((r) =>
          registry?.register({
            id: `loupe.readout.${r}`,
            label: `Readout: ${r}`,
            invoker: {
              timing: 'immediate',
              run: () => {
                ran.push(r);
              },
            },
          } satisfies Action),
        );
        return () => {
          for (const off of offs) off?.();
        };
      }, [registry]);
      return null;
    }
    render(
      <ActionsProvider>
        <Spy />
        <Both
          settings={settings({ readouts: ['token', 'contrast'] })}
          sources={{ live: live.source }}
        />
      </ActionsProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Token' }), { altKey: true });
    expect(ran).toEqual(['contrast']);
  });

  it('presses the toggle of the source that renders, not the one wanted', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels', { status: 'install playwright' });
    render(
      <Both
        settings={settings({ source: 'pixels' })}
        sources={{ live: live.source, pixels: pixels.source }}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Live' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pixels' })).not.toBeChecked();
  });

  it('asks again for the pressed source when it stands in for the one wanted', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels', { status: 'install playwright' });
    const ran = vi.fn();
    function Spy() {
      const registry = useActionsRegistry();
      useEffect(
        () =>
          registry?.register({
            id: 'loupe.source.live',
            label: 'Source: live',
            invoker: { timing: 'immediate', run: ran },
          } satisfies Action),
        [registry],
      );
      return null;
    }
    render(
      <ActionsProvider>
        <Spy />
        <Both
          settings={settings({ source: 'pixels' })}
          sources={{ live: live.source, pixels: pixels.source }}
        />
      </ActionsProvider>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Live' }));
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it('sends no update for the remount StrictMode forces', () => {
    const live = fakeSource('live');
    render(
      <StrictMode>
        <Both settings={settings()} sources={{ live: live.source }} />
      </StrictMode>,
    );
    expect(live.update).not.toHaveBeenCalled();
  });

  it('focuses its own lens before a toggle fires, so the action lands there', () => {
    const live = fakeSource('live');
    let current = 'a';
    const landed: string[] = [];
    function Spy() {
      const registry = useActionsRegistry();
      useEffect(
        () =>
          registry?.register({
            id: 'loupe.source.pixels',
            label: 'Source: pixels',
            invoker: {
              timing: 'immediate',
              run: () => {
                landed.push(current);
              },
            },
          } satisfies Action),
        [registry],
      );
      return null;
    }
    const ids = (lensId: string) => ({ ...IDS, lensId });
    const chromeOf = (lensId: string) => (
      <div data-testid={`chrome-${lensId}`}>
        <LensChrome
          lens={ids(lensId)}
          settings={settings()}
          sources={{ live: live.source }}
          reticle={{ x: 0, y: 0 }}
          size={SIZE}
          slotScale={{ x: 1, y: 1 }}
          describe={String}
          onFocus={(id) => {
            current = id;
          }}
        />
      </div>
    );
    render(
      <ActionsProvider>
        <Spy />
        {chromeOf('a')}
        {chromeOf('b')}
      </ActionsProvider>,
    );
    fireEvent.click(within(screen.getByTestId('chrome-b')).getByRole('radio', { name: 'Pixels' }));
    expect(landed).toEqual(['b']);
  });
});

describe('LensSlot comparisons', () => {
  const conditionsOf = (attach: ReturnType<typeof fakeSource>['attach']) =>
    attach.mock.calls.map(([, r]) => r.conditions);

  it('attaches only the compared request in Swap', () => {
    const live = fakeSource('live');
    render(
      <Both settings={settings({ compare: 'b', view: 'swap' })} sources={{ live: live.source }} />,
    );
    expect(conditionsOf(live.attach)).toEqual(['b']);
  });

  it('attaches the story as it is on the left and the compared one on the right in Split', () => {
    const live = fakeSource('live');
    render(
      <Both
        settings={settings({ compare: 'b', view: 'split', seam: 0.25 })}
        sources={{ live: live.source }}
      />,
    );
    expect(conditionsOf(live.attach)).toEqual([null, 'b']);
    const slot = requireValue(
      screen.getByTestId('slot').querySelector<HTMLElement>('.lk-lens-slot'),
    );
    expect(slot.dataset.view).toBe('split');
    expect(slot.style.getPropertyValue('--lk-lens-seam')).toBe(`${SIZE.width * 0.25}px`);
    const sides = [...slot.querySelectorAll<HTMLElement>('.lk-lens-side')].map(
      (s) => s.dataset.side,
    );
    expect(sides).toEqual(['base', 'compared']);
  });

  it('compares the two sides at one DPR in Split, the first, however many the lens shows', () => {
    const pixels = fakeSource('pixels', { label: (r) => `Pixels ${r.dpr}×` });
    render(
      <Both
        settings={settings({ source: 'pixels', dprs: [1, 2], compare: 'b', view: 'split' })}
        sources={{ pixels: pixels.source }}
      />,
    );
    expect(pixels.attach.mock.calls.map(([, r]) => [r.dpr, r.conditions, r.size.width])).toEqual([
      [1, null, SIZE.width],
      [1, 'b', SIZE.width],
    ]);
    expect(chrome().textContent).not.toContain('Pixels 2×');
  });

  it('says why Difference cannot show, with no Pixels source', () => {
    const live = fakeSource('live');
    render(
      <Both
        settings={settings({ compare: 'b', view: 'difference' })}
        sources={{ live: live.source }}
      />,
    );
    expect(
      within(screen.getByTestId('slot')).getByText('Pixels unavailable: not provided'),
    ).toBeTruthy();
    expect(live.attach).not.toHaveBeenCalled();
  });

  it('says why Difference cannot show while Pixels is unavailable', () => {
    const pixels = fakeSource('pixels', { status: 'install playwright' });
    render(
      <Both
        settings={settings({ compare: 'b', view: 'difference' })}
        sources={{ pixels: pixels.source }}
      />,
    );
    expect(
      within(screen.getByTestId('slot')).getByText('Pixels unavailable: install playwright'),
    ).toBeTruthy();
  });

  it('captures both sides from Pixels for Difference, even on a Live lens', async () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels');
    const capture = vi.fn(async (_r: LensSourceRequest<string>) => ({
      reason: 'Nothing under the reticle',
    }));
    pixels.source.capture = capture;
    render(
      <Both
        settings={settings({ source: 'live', compare: 'b', view: 'difference' })}
        sources={{ live: live.source, pixels: pixels.source }}
      />,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(capture.mock.calls.map(([r]) => r.conditions)).toEqual([null, 'b']);
    expect(live.attach).not.toHaveBeenCalled();
    expect(within(screen.getByTestId('slot')).getByText('Nothing under the reticle')).toBeTruthy();
    // A message stands in for the diff, so nothing stale shows beneath it.
    expect(screen.getByTestId('slot').querySelector('canvas')?.hidden).toBe(true);
  });

  it("captures Difference again when the display's density changes", async () => {
    const dprDescriptor = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    const media = makeMatchMedia({
      '(pointer: coarse)': false,
      '(hover: hover)': true,
      '(resolution: 1dppx)': true,
    });
    vi.stubGlobal('matchMedia', media.mm);
    try {
      const pixels = fakeSource('pixels');
      const capture = vi.fn(async (_r: LensSourceRequest<string>) => ({
        reason: 'Nothing under the reticle',
      }));
      pixels.source.capture = capture;
      render(
        <Both
          settings={settings({ compare: 'b', view: 'difference' })}
          sources={{ pixels: pixels.source }}
        />,
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(capture).toHaveBeenCalledTimes(2);
      // The window moves to a 2x display; the reticle stays where it was.
      Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
      act(() => media.fire('(resolution: 1dppx)', false));
      await act(async () => {
        await new Promise((r) => setTimeout(r, LENS_REST_MS + 10));
      });
      expect(capture).toHaveBeenCalledTimes(4);
    } finally {
      vi.unstubAllGlobals();
      if (dprDescriptor) Object.defineProperty(window, 'devicePixelRatio', dprDescriptor);
    }
  });

  it('captures Difference at once under StrictMode, not after the rest a repeat waits', async () => {
    const pixels = fakeSource('pixels');
    const capture = vi.fn(async (_r: LensSourceRequest<string>) => ({
      reason: 'Nothing under the reticle',
    }));
    pixels.source.capture = capture;
    render(
      <Both
        settings={settings({ source: 'pixels', compare: 'b', view: 'difference' })}
        sources={{ pixels: pixels.source }}
      />,
      {
        reactStrictMode: true,
      },
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(capture.mock.calls.map(([r]) => r.conditions)).toEqual([null, 'b']);
  });

  it('labels a Live lens in Difference with the Pixels source it really shows', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels', { label: (r) => `Pixels ${r.dpr}×` });
    pixels.source.capture = async () => ({ reason: 'later' });
    render(
      <Both
        settings={settings({ source: 'live', compare: 'b', view: 'difference', dprs: [2, 1] })}
        sources={{ live: live.source, pixels: pixels.source }}
      />,
    );
    const chrome = within(screen.getByTestId('chrome'));
    expect(chrome.getByText('Pixels 2×')).toBeTruthy();
    expect(chrome.queryByText('Live', { selector: '.lk-lens-chrome__label' })).toBeNull();
  });

  it('labels a Difference lens with why Pixels cannot answer', () => {
    const live = fakeSource('live');
    render(
      <Both
        settings={settings({ source: 'live', compare: 'b', view: 'difference' })}
        sources={{ live: live.source }}
      />,
    );
    const label = screen.getByTestId('chrome').querySelector('.lk-lens-chrome__label');
    expect(label?.textContent).toBe('Pixels unavailable: not provided');
  });

  it('tells describe which source the lens really shows', () => {
    const live = fakeSource('live');
    const pixels = fakeSource('pixels');
    pixels.source.capture = async () => ({ reason: 'later' });
    const seen: (string | null)[] = [];
    const shared = {
      lens: IDS,
      sources: { live: live.source, pixels: pixels.source },
      reticle: { x: 1, y: 2 },
      size: SIZE,
      slotScale: { x: 1, y: 1 },
      describe: (c: string, at: { source: string | null }) => {
        seen.push(`${c}:${at.source}`);
        return c;
      },
    };
    render(
      <>
        <LensChrome
          {...shared}
          settings={settings({ source: 'live', compare: 'b', view: 'swap' })}
        />
        <LensChrome
          {...shared}
          settings={settings({ source: 'live', compare: 'c', view: 'difference' })}
        />
      </>,
    );
    expect(new Set(seen)).toEqual(new Set(['b:live', 'c:pixels']));
  });
});
