import { act, fireEvent, render, screen } from '@testing-library/react';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { type ReactNode, useRef } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LensRegionsContext, useLensRegion } from '../regions/lensRegionContext';
import { createLensRegions } from '../regions/lensRegions';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { createPixelSource } from '../sources/pixelSource';
import { LiteLoupe, type LiteLoupeProps } from './LiteLoupe';

const realGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realGetContext;
});
afterEach(() => vi.restoreAllMocks());

/** A source that marks its slot and records every request it is sent. */
function recordingSource(color = '#ff0000') {
  const requests: LensSourceRequest<unknown>[] = [];
  const detached = vi.fn();
  const source: LensSource<unknown> = {
    kind: 'live',
    produces: 'dom',
    label: () => 'Recorded',
    status: () => true,
    subscribe: () => () => {},
    sample: () => color,
    attach(slot, request) {
      requests.push(request);
      const mark = slot.ownerDocument.createElement('i');
      mark.className = 'lk-test-mark';
      slot.append(mark);
      return {
        update: (next) => requests.push(next),
        detach: () => {
          detached();
          mark.remove();
        },
      };
    },
  };
  return { source, requests, detached };
}

function Host({
  wrap = (c) => c,
  ...props
}: Omit<LiteLoupeProps, 'hostRef'> & {
  wrap?: (children: ReactNode) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  return wrap(
    <div ref={ref} data-testid="host">
      <LiteLoupe hostRef={ref} {...props} />
    </div>,
  );
}

const host = () => screen.getByTestId('host');
const bubble = () => document.querySelector<HTMLElement>('.lk-loupe');
/** jsdom lays nothing out, so a client point is already a host point. */
const move = (x: number, y: number) => fireEvent.pointerMove(host(), { clientX: x, clientY: y });

describe('<LiteLoupe>', () => {
  it('shows a bubble on hover whose slot holds the source’s canvas', () => {
    const canvas = document.createElement('canvas');
    const source = createPixelSource<unknown>({ source: () => canvas, onFrame: () => {} });
    render(<Host source={source} enabled />);
    expect(bubble()).toBeNull();
    move(40, 25);
    expect(bubble()?.querySelector('canvas.lk-loupe__canvas')).not.toBeNull();
  });

  it('sends the source the lens’s reticle in client px, its factor and its box', () => {
    const { source, requests } = recordingSource();
    render(<Host source={source} enabled factor={3} diameter={120} />);
    move(40, 25);
    expect(requests.at(-1)).toMatchObject({
      reticle: { x: 40, y: 25 },
      factor: 3,
      size: { width: 120, height: 120 },
      conditions: null,
    });
  });

  it('lets go of the source when the bubble goes', () => {
    const { source, detached } = recordingSource();
    render(<Host source={source} enabled />);
    move(40, 25);
    expect(document.querySelector('.lk-test-mark')).not.toBeNull();
    fireEvent.pointerLeave(host());
    expect(bubble()).toBeNull();
    expect(detached).toHaveBeenCalled();
  });

  it('portals outside the host, so a lens placed past its edge is not clipped', () => {
    const { source } = recordingSource();
    const place = () => ({ center: { x: -300, y: 40 }, width: 100, height: 60 });
    render(<Host source={source} enabled place={place} />);
    move(40, 25);
    const b = bubble() as HTMLElement;
    expect(b.parentElement).toBe(document.body);
    expect(host().contains(b)).toBe(false);
    // Its box, left edge to right, lies wholly left of the host's.
    expect(Number.parseFloat(b.style.getPropertyValue('--lk-loupe-x'))).toBe(-350);
    expect(Number.parseFloat(b.style.getPropertyValue('--lk-loupe-y'))).toBe(10);
  });

  it('portals into the lab body around it', () => {
    const { source } = recordingSource();
    render(
      <Host
        source={source}
        enabled
        wrap={(c) => (
          <div className="lk-lab__body" data-testid="body">
            {c}
          </div>
        )}
      />,
    );
    move(40, 25);
    expect(bubble()?.parentElement).toBe(screen.getByTestId('body'));
  });

  it('peeks while the peek key is held, and stops on release', () => {
    const { source } = recordingSource();
    render(<Host source={source} enabled={false} />);
    move(40, 25);
    giveKeys(host());
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(bubble()).not.toBeNull();
    act(() => {
      fireEvent.keyUp(window, { key: 'Alt' });
    });
    expect(bubble()).toBeNull();
  });

  it('picks the color its source shows under a click, while the eyedropper is on', () => {
    const { source } = recordingSource('#00ff00');
    const onPick = vi.fn();
    render(<Host source={source} enabled={false} dropping onPick={onPick} />);
    const at = { button: 0, pointerId: 1, clientX: 20, clientY: 20 };
    move(20, 20);
    fireEvent.pointerDown(host(), at);
    fireEvent.pointerUp(host(), at);
    fireEvent.click(host(), at);
    expect(onPick).toHaveBeenCalledWith('#00ff00');
  });

  it('shows the region under the pointer when given no source', () => {
    const { source } = recordingSource();
    const regions = createLensRegions<unknown>();
    const sources = { live: source };
    function Region() {
      const ref = useRef<HTMLDivElement | null>(null);
      useLensRegion(ref, sources);
      return <div ref={ref} data-testid="region" />;
    }
    render(
      <LensRegionsContext.Provider value={regions}>
        <Host enabled />
        <Region />
      </LensRegionsContext.Provider>,
    );
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([screen.getByTestId('region')]);
    move(40, 25);
    expect(bubble()?.querySelector('.lk-test-mark')).not.toBeNull();
  });

  it('attaches its source once across moves, and detaches the old one before attaching a new', () => {
    const log: string[] = [];
    const logged = (name: string): LensSource<unknown> => ({
      ...recordingSource().source,
      attach: () => {
        log.push(`attach ${name}`);
        return {
          update: () => log.push(`update ${name}`),
          detach: () => log.push(`detach ${name}`),
        };
      },
    });
    const a = logged('a');
    const b = logged('b');
    const { rerender } = render(<Host source={a} enabled />);
    move(40, 25);
    move(41, 25);
    move(42, 26);
    expect(log.filter((l) => l.startsWith('attach'))).toEqual(['attach a']);
    expect(log.filter((l) => l === 'update a').length).toBeGreaterThanOrEqual(2);
    log.length = 0;
    rerender(<Host source={b} enabled />);
    expect(log).toEqual(['detach a', 'attach b']);
  });

  it('renders into the host’s themed ancestor outside a lab, so a scoped theme reaches the lens', () => {
    const { source } = recordingSource();
    render(
      <Host
        source={source}
        enabled
        wrap={(c) => (
          <div data-wzl-theme="dusk" data-wzl-mode="dark" data-testid="themed">
            {c}
          </div>
        )}
      />,
    );
    move(40, 25);
    const b = bubble() as HTMLElement;
    expect(b.parentElement).toBe(screen.getByTestId('themed'));
    expect(host().contains(b)).toBe(false);
    expect(b.classList.contains('lk-loupe--fixed')).toBe(true);
  });

  it('seats the lens past a themed ancestor that clips, carrying its theme and mode', () => {
    const { source } = recordingSource();
    render(
      <Host
        source={source}
        enabled
        wrap={(c) => (
          <div data-wzl-theme="dusk" data-wzl-mode="dark" data-testid="themed">
            {c}
          </div>
        )}
      />,
    );
    screen.getByTestId('themed').setAttribute('style', 'overflow: hidden; transform: scale(1)');
    move(40, 25);
    const b = bubble() as HTMLElement;
    expect(b.parentElement).toBe(document.body);
    expect(b.getAttribute('data-wzl-theme')).toBe('dusk');
    expect(b.getAttribute('data-wzl-mode')).toBe('dark');
  });

  it('carries a mode its themed ancestor changes to under a still lens', async () => {
    const { source } = recordingSource();
    render(
      <Host
        source={source}
        enabled
        wrap={(c) => (
          <div data-wzl-mode="light" data-testid="themed">
            {c}
          </div>
        )}
      />,
    );
    const themed = screen.getByTestId('themed');
    themed.setAttribute('style', 'contain: paint');
    move(40, 25);
    expect(bubble()?.getAttribute('data-wzl-mode')).toBe('light');
    await act(async () => themed.setAttribute('data-wzl-mode', 'dark'));
    expect(bubble()?.getAttribute('data-wzl-mode')).toBe('dark');
  });
});
