import '@weasel-js/theme/tokens.css';
import '@weasel-js/labkit/styles.css';
import './RoutingLab.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Lab } from '@weasel-js/labkit';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { routeInstrument as pagesRoute } from '../34-lab-pages/routeInstrument';
import { ROUTE_BOXES } from './config';
import { routeInstrument } from './routeInstrument';

beforeAll(async () => {
  await page.viewport(1600, 900);
});
afterEach(cleanup);

const LAB: CSSProperties = { width: 900, height: 600 };

/** The first box's handle, once the lab has mounted its trial. */
const handle = () => screen.findByRole('button', { name: 'Move the first box' });
/** Where the first box is, in world units: the trial opens at zoom 1 with no pan. */
const placed = (el: HTMLElement) =>
  ['--routing-x', '--routing-y'].map((name) => parseFloat(el.style.getPropertyValue(name)));

/** A pointer event at a client point: the press on the handle, the rest where the drag listens, on the document. */
function pointer(target: EventTarget, type: string, x: number, y: number) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y,
  }));
}

describe.each([['step 33', routeInstrument], ['step 34', pagesRoute]])('%s', (_name, instrument) => {
  const mount = (around: (lab: ReactNode) => ReactNode) =>
    render(around(<div style={LAB}><Lab instruments={[instrument]} loupe={false} devtools={false} /></div>), {
      wrapper: withIcons,
    });

  it('keeps a box under the pointer when the frame scrolls partway through its drag', async () => {
    let frame: HTMLDivElement | null = null;
    mount((lab) => (
      <div ref={(el) => { frame = el; }} style={{ height: 400, overflow: 'auto' }}>
        {lab}
        <div style={{ height: 1200 }} />
      </div>
    ));
    const box = await handle();
    const r = box.getBoundingClientRect();
    const [x, y] = [r.left + 10, r.top + 10];
    pointer(box, 'pointerdown', x, y);
    frame!.scrollTop = 50;
    pointer(document, 'pointermove', x + 10, y);
    pointer(document, 'pointerup', x + 10, y);
    // The page moved up 50 under a pointer that stayed: the grabbed point is 50 further down the world. The drag's
    // listeners are native, so React renders the commit after them, not inside the dispatch.
    await expect.poll(() => placed(box)).toEqual([ROUTE_BOXES.from.x + 10, ROUTE_BOXES.from.y + 50]);
  });

  it('moves a box as far as the pointer under a lab shown at twice its size', async () => {
    mount((lab) => <div style={{ transform: 'scale(2)', transformOrigin: '0 0' }}>{lab}</div>);
    const box = await handle();
    const r = box.getBoundingClientRect();
    const [x, y] = [r.left + 10, r.top + 10];
    pointer(box, 'pointerdown', x, y);
    pointer(document, 'pointermove', x + 20, y + 10);
    pointer(document, 'pointerup', x + 20, y + 10);
    // Dividing the scale out of a measured rect leaves float error in the millionths.
    const rounded = () => placed(box).map((v) => Math.round(v * 1000) / 1000);
    await expect.poll(rounded).toEqual([ROUTE_BOXES.from.x + 10, ROUTE_BOXES.from.y + 5]);
  });
});
