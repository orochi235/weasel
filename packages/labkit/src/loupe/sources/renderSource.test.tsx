import { act, render } from '@testing-library/react';
import { createContext, useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { labZoomAt } from '../../canvas/camera';
import type { LoupeRenderArgs } from '../lite/types';
import type { LensSourceRequest } from './lensSource';
import { createRenderSource, domLensContent, RenderSourcePortals } from './renderSource';

const Theme = createContext('none');

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 130, y: 70 },
  factor: 4,
  size: { width: 80, height: 60 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

function Shown({ factor }: { factor: number }) {
  return <span data-testid="shown">{`${useContext(Theme)} ${factor}`}</span>;
}

function hostAt(left: number, top: number): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width: 200,
      height: 100,
      right: left + 200,
      bottom: top + 100,
      x: left,
      y: top,
    }) as DOMRect;
  document.body.append(el);
  return el;
}

describe('createRenderSource', () => {
  it('gives each slot its own portal key, though a Split lens’s slots share a lens id', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const source = createRenderSource<null>((r) => <Shown factor={r.factor} />);
    render(<RenderSourcePortals source={source} />);
    const left = document.createElement('div');
    const right = document.createElement('div');
    act(() => {
      source.attach(left, request);
      source.attach(right, { ...request, factor: 8 });
    });
    expect(left.textContent).toBe('none 4');
    expect(right.textContent).toBe('none 8');
    expect(error.mock.calls.some((c) => String(c[0]).includes('same key'))).toBe(false);
    error.mockRestore();
  });

  it('ignores a handle once it is detached, or its slot attached again', () => {
    const source = createRenderSource<null>(() => null);
    const slot = document.createElement('div');
    const old = source.attach(slot, request);
    old.detach();
    old.update({ ...request, factor: 8 });
    expect(source.cells().has(slot)).toBe(false);
    const stale = source.attach(slot, request);
    const fresh = source.attach(slot, { ...request, factor: 2 });
    stale.update({ ...request, factor: 8 });
    stale.detach();
    expect(source.cells().get(slot)?.factor).toBe(2);
    fresh.detach();
    expect(source.cells().has(slot)).toBe(false);
  });

  it('portals its content into each slot, inside the host’s contexts', () => {
    const source = createRenderSource<null>((r) => <Shown factor={r.factor} />);
    render(
      <Theme.Provider value="dark">
        <RenderSourcePortals source={source} />
      </Theme.Provider>,
    );
    const slot = document.createElement('div');
    document.body.append(slot);
    let handle!: ReturnType<typeof source.attach>;
    act(() => {
      handle = source.attach(slot, request);
    });
    expect(slot.textContent).toBe('dark 4');
    act(() => handle.update({ ...request, factor: 8 }));
    expect(slot.textContent).toBe('dark 8');
    act(() => handle.detach());
    expect(slot.textContent).toBe('');
    slot.remove();
  });

  it('re-renders every slot on refresh', () => {
    let label = 'one';
    const source = createRenderSource<null>(() => <span>{label}</span>);
    render(<RenderSourcePortals source={source} />);
    const slot = document.createElement('div');
    act(() => {
      source.attach(slot, request);
    });
    expect(slot.textContent).toBe('one');
    label = 'two';
    act(() => source.refresh());
    expect(slot.textContent).toBe('two');
  });
});

describe('domLensContent', () => {
  it('draws the content again at the host’s camera zoomed about the reticle, in the host’s px', () => {
    const host = hostAt(100, 50);
    const view = { zoom: 2, pan: { x: 10, y: 0 } };
    const drawn = vi.fn((_: LoupeRenderArgs) => null);
    const source = createRenderSource<null>(
      domLensContent({ host: () => host, view: () => view, render: drawn }),
    );
    render(<RenderSourcePortals source={source} />);
    const slot = document.createElement('div');
    let handle!: ReturnType<typeof source.attach>;
    act(() => {
      handle = source.attach(slot, request);
    });
    const aim = { x: 30, y: 20 };
    expect(drawn).toHaveBeenLastCalledWith({
      view: labZoomAt(view, 4, aim),
      factor: 4,
      mode: 'vector',
      size: { width: 200, height: 100 },
    });
    // Half the lens less the aim brings the reticle to the lens's middle.
    const stage = slot.querySelector<HTMLElement>('.lk-loupe__stage');
    expect(stage?.style.transform).toBe('translate(10px, 10px)');
    act(() => handle.update({ ...request, factor: 6 }));
    expect(drawn).toHaveBeenLastCalledWith(
      expect.objectContaining({ view: labZoomAt(view, 6, aim), factor: 6 }),
    );
    host.remove();
  });
});
