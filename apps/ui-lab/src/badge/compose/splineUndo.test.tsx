import '../../labTestSetup';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { defineInstrument, Lab } from '@weasel-js/labkit';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { composeConfig } from './composeConfig';
import { ComposeInstrument } from './ComposeInstrument';
import { polarPoint } from './splineGeometry';

const realCTM = SVGSVGElement.prototype.getScreenCTM;
beforeAll(() => {
  SVGSVGElement.prototype.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) as DOMMatrix;
});
afterAll(() => {
  SVGSVGElement.prototype.getScreenCTM = realCTM;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const SPLINE = [defineInstrument({
  ...ComposeInstrument,
  defaultConfig: () => {
    const config = composeConfig.defaults();
    return { ...config, shape: { ...config.shape, base: 'octant-spline' as const } };
  },
})];

const fire = (el: Element, type: string, init: PointerEventInit) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons: 1, pointerId: 1, button: 0, ...init }));

describe("the spline editor's drag", () => {
  it('is one undo step, however long it pauses', async () => {
    await renderSettled(<Lab instruments={SPLINE} />, { wrapper: withIcons });
    const svg = document.querySelector('svg[viewBox="-8 -80 90 90"]')!;
    const host = svg.parentElement!;
    const label = () => screen.queryByText(/^\(0\.25, /);
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.0');
    vi.useFakeTimers({ toFake: ['Date'] });
    const at = polarPoint('octant', 0.25, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 6, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 9, clientY: at.y });
    });
    expect(label()).toBeNull();
    vi.setSystemTime(Date.now() + 2000);
    act(() => {
      fire(host, 'pointermove', { clientX: at.x + 14, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x + 14, clientY: at.y, buttons: 0 });
    });
    expect(label()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.0');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('records no step for a press that never moves the dot', async () => {
    await renderSettled(<Lab instruments={SPLINE} />, { wrapper: withIcons });
    const host = document.querySelector('svg[viewBox="-8 -80 90 90"]')!.parentElement!;
    const at = polarPoint('octant', 0.25, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x, clientY: at.y, buttons: 0 });
    });
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('records no step for a drag that is canceled', async () => {
    await renderSettled(<Lab instruments={SPLINE} />, { wrapper: withIcons });
    const host = document.querySelector('svg[viewBox="-8 -80 90 90"]')!.parentElement!;
    const label = () => screen.queryByText(/^\(0\.25, /);
    const at = polarPoint('octant', 0.25, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 6, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 9, clientY: at.y });
      fire(host, 'pointercancel', { clientX: at.x + 9, clientY: at.y, buttons: 0 });
    });
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.0');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('records no step for an Alt-click with no room to insert', async () => {
    await renderSettled(<Lab instruments={SPLINE} />, { wrapper: withIcons });
    const host = document.querySelector('svg[viewBox="-8 -80 90 90"]')!.parentElement!;
    const label = () => screen.queryByText(/^\(0\.25, /);
    vi.useFakeTimers({ toFake: ['Date'] });
    const from = polarPoint('octant', 0.25, 30);
    const to = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: from.x, clientY: from.y });
      fire(host, 'pointermove', { clientX: to.x, clientY: to.y });
      fire(host, 'pointerup', { clientX: to.x, clientY: to.y, buttons: 0 });
      host.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: to.x, clientY: to.y }));
    });
    expect(label()).toBeNull();
    vi.setSystemTime(Date.now() + 2000);
    const between = polarPoint('octant', 0.4975, 45);
    act(() => {
      fire(host, 'pointerdown', { clientX: between.x, clientY: between.y, altKey: true });
      fire(host, 'pointerup', { clientX: between.x, clientY: between.y, buttons: 0, altKey: true });
      host.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: between.x, clientY: between.y, altKey: true }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.0');
  });

  it('takes a burst of scrolls over one dot as one undo step', async () => {
    await renderSettled(<Lab instruments={SPLINE} />, { wrapper: withIcons });
    const host = document.querySelector('svg[viewBox="-8 -80 90 90"]')!.parentElement!;
    const label = () => screen.queryByText(/^\(0\.25, /);
    vi.useFakeTimers({ toFake: ['Date'] });
    const at = polarPoint('octant', 0.25, 30);
    for (let k = 0; k < 3; k++) {
      act(() => {
        host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, deltaY: -100 }));
      });
    }
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.3');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(label()).toHaveTextContent('(0.25, 30.0) w1.0');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });
});
