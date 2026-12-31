/**
 * A trial's overview: a press in it moves the stage's camera there, and the
 * pointer over it is published as the overview's, which the stage then draws.
 *
 * jsdom lays nothing out, so every rect measures zero: a client point is
 * already box-relative, and the stage's viewport has no size to center in —
 * centering puts the pressed world point at the stage's origin instead.
 */

import { act } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import type { PointerContextValue } from '@weasel-js/routing/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STAGE_VIEW_ID } from '../canvas/CameraInput';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import { OVERVIEW_VIEW_ID, TrialOverview } from './TrialOverview';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  proto.hasPointerCapture = vi.fn(() => true);
});

function pointer(el: Element, type: string, x: number, y: number, buttons = 1) {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
    }),
  );
}

/** Content 400×300 in a 200×150 box, 6px in: scale 0.46, so box (100, 75)
 *  is content (200, 150). */
async function mount(overviews = 1) {
  let store: PointerContextValue | null = null;
  const pictured = defineInstrument<Record<string, never>, Record<string, never>>({
    name: 'Pictured',
    initialState: () => ({}),
    render: (ctx) => {
      store = ctx.trial.pointer;
      return <div data-testid="picture" />;
    },
    stage: {
      size: { width: 400, height: 300 },
      overlay: () =>
        ['first', 'second']
          .slice(0, overviews)
          .map((key) => (
            <TrialOverview
              key={key}
              width={200}
              height={150}
              render={() => <div data-testid="thumb" />}
            />
          )),
    },
  });
  const r = await renderSettled(<Lab instruments={[pictured]} />, {
    wrapper: withIcons,
  });
  const box = r.container.querySelector('.lk-overview__box');
  const content = r.container.querySelector('.lk-stage__content') as HTMLElement | null;
  if (!box || !content) throw new Error('no overview or stage');
  return { ...r, box, content, store: () => store as PointerContextValue | null };
}

const px = (el: HTMLElement, name: string) => Number.parseFloat(el.style.getPropertyValue(name));

describe('<TrialOverview>', () => {
  it('draws the instrument-supplied content, not the instrument itself', async () => {
    const h = await mount();
    expect(h.box.querySelector('[data-testid="thumb"]')).not.toBeNull();
    expect(h.box.querySelector('[data-testid="picture"]')).toBeNull();
  });

  it('keeps the copy it draws out of focus and the accessibility tree', async () => {
    const h = await mount();
    const content = h.box.querySelector('.lk-overview__content');
    expect(content?.hasAttribute('inert')).toBe(true);
    expect(h.box.getAttribute('tabindex')).toBe('0');
  });

  it('lays the content out where the stage does when bounds frame part of it', async () => {
    const framedPart = defineInstrument<Record<string, never>, Record<string, never>>({
      name: 'Framed',
      initialState: () => ({}),
      render: () => <div />,
      stage: {
        size: { width: 400, height: 300 },
        overlay: () => (
          <TrialOverview
            width={200}
            height={150}
            bounds={{ x: 100, y: 50, width: 200, height: 100 }}
            render={() => <div />}
          />
        ),
      },
    });
    const r = await renderSettled(<Lab instruments={[framedPart]} />, { wrapper: withIcons });
    const content = r.container.querySelector('.lk-overview__content') as HTMLElement;
    // Fit: scale (200 - 12) / 200 = 0.94, centered on (200, 100), so the stage's origin sits at box x -88.
    expect(content.style.getPropertyValue('--lk-overview-cw')).toBe('400px');
    expect(content.style.getPropertyValue('--lk-overview-ch')).toBe('300px');
    expect(px(content, '--lk-overview-x')).toBeCloseTo(-88, 1);
  });

  it('moves the stage camera to the pressed point', async () => {
    const h = await mount();
    await act(async () => {
      pointer(h.box, 'pointerdown', 100, 75);
      pointer(h.box, 'pointerup', 100, 75, 0);
    });
    expect(px(h.content, '--lk-stage-x')).toBeCloseTo(-200);
    expect(px(h.content, '--lk-stage-y')).toBeCloseTo(-150);
  });

  it('moves the stage camera to the pressed point when an ancestor draws the overview at twice its size', async () => {
    const h = await mount();
    Object.defineProperty(h.box, 'offsetWidth', { value: 200 });
    Object.defineProperty(h.box, 'offsetHeight', { value: 150 });
    (h.box as HTMLElement).getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 });
    await act(async () => {
      pointer(h.box, 'pointerdown', 200, 150);
      pointer(h.box, 'pointerup', 200, 150, 0);
    });
    expect(px(h.content, '--lk-stage-x')).toBeCloseTo(-200);
    expect(px(h.content, '--lk-stage-y')).toBeCloseTo(-150);
  });

  it('follows a drag with the camera, and never pans the stage by it', async () => {
    const h = await mount();
    await act(async () => {
      pointer(h.box, 'pointerdown', 100, 75);
      pointer(h.box, 'pointermove', 110, 75);
      pointer(h.box, 'pointermove', 123, 75);
      pointer(h.box, 'pointerup', 123, 75, 0);
    });
    // Box x 123 is content x 250 — a stage pan by the 23px drag would land
    // elsewhere.
    expect(px(h.content, '--lk-stage-x')).toBeCloseTo(-250);
  });

  it("keeps Safari's trackpad pinch over it from reaching the stage", async () => {
    const h = await mount();
    const host = h.container.querySelector('.lk-stage') as HTMLElement;
    const heard = vi.fn();
    for (const kind of ['gesturestart', 'gesturechange', 'gestureend']) {
      host.addEventListener(kind, heard);
      h.box.dispatchEvent(new Event(kind, { bubbles: true, cancelable: true }));
    }
    expect(heard).not.toHaveBeenCalled();
  });

  it('cancels a pinch over it, so the browser does not zoom the page, and leaves a scroll alone', async () => {
    const h = await mount();
    const pinches = [
      new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: 4 }),
      ...['gesturestart', 'gesturechange', 'gestureend'].map(
        (kind) => new Event(kind, { bubbles: true, cancelable: true }),
      ),
    ];
    for (const pinch of pinches) {
      h.box.dispatchEvent(pinch);
      expect(pinch.defaultPrevented).toBe(true);
    }
    const scroll = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 4 });
    h.box.dispatchEvent(scroll);
    expect(scroll.defaultPrevented).toBe(false);
  });

  it("publishes the pointer over it as the overview's, and the stage draws it", async () => {
    const h = await mount();
    await act(async () => pointer(h.box, 'pointermove', 100, 75, 0));
    const p = h.store()?.get();
    expect(p?.viewId?.startsWith(OVERVIEW_VIEW_ID)).toBe(true);
    expect(p?.world.x).toBeCloseTo(200);
    expect(p?.world.y).toBeCloseTo(150);
    expect(h.container.querySelector('.lk-stage .lk-linked-cursor')).not.toBeNull();
  });

  it('publishes each overview’s pointer under a view id of its own', async () => {
    const h = await mount(2);
    const [first, second] = h.container.querySelectorAll('.lk-overview__box');
    if (!first || !second) throw new Error('two overviews');
    await act(async () => pointer(first, 'pointermove', 100, 75, 0));
    const a = h.store()?.get()?.viewId;
    await act(async () => pointer(second, 'pointermove', 100, 75, 0));
    const b = h.store()?.get()?.viewId;
    expect(a?.startsWith(OVERVIEW_VIEW_ID)).toBe(true);
    expect(b?.startsWith(OVERVIEW_VIEW_ID)).toBe(true);
    expect(a).not.toBe(b);
  });

  it("publishes the stage's pointer as the stage's, so the stage draws none", async () => {
    const h = await mount();
    const host = h.container.querySelector('.lk-stage') as HTMLElement;
    await act(async () => pointer(host, 'pointermove', 10, 10, 0));
    expect(h.store()?.get()?.viewId?.startsWith(STAGE_VIEW_ID)).toBe(true);
    expect(h.container.querySelector('.lk-stage .lk-linked-cursor')).toBeNull();
  });
});
