import { afterEach, describe, expect, it } from 'vitest';
import { fixedSeat } from './fixedSeat';

afterEach(() => { document.body.replaceChildren(); });

/** Mounts `html` under a body with no margin, and returns the element `#from`, looked up inside `#shadow`'s root too. */
function mount(html: string, shadow = ''): Element {
  document.body.innerHTML = `<style>body { margin: 0 } .box { width: 200px; height: 100px }</style>${html}`;
  const shadowHost = document.getElementById('shadow');
  if (!shadowHost) return document.getElementById('from')!;
  const root = shadowHost.attachShadow({ mode: 'open' });
  root.innerHTML = shadow;
  return root.getElementById('from')!;
}

/** Where a fixed box at `left`, `top` in `host` is drawn, in client px. */
function drawnAt(host: HTMLElement, left: number, top: number): { x: number; y: number } {
  const box = document.createElement('div');
  // Important, so a test's stylesheet moving the host's children leaves this box where it is put.
  box.style.cssText = ['all: initial', 'position: fixed', 'margin: 0', 'width: 0', 'height: 0',
    `left: ${left}px`, `top: ${top}px`].map((d) => `${d} !important`).join('; ');
  host.appendChild(box);
  const r = box.getBoundingClientRect();
  box.remove();
  return { x: r.left, y: r.top };
}

/** Where a fixed box placed by `from`'s seat to land at client (`x`, `y`) is drawn. */
function landing(from: Element, x: number, y: number): { x: number; y: number } {
  const seat = fixedSeat(from);
  const local = seat.toLocal(x, y);
  return drawnAt(seat.host, local.x, local.y);
}

const expectLands = (from: Element): void => {
  const at = landing(from, 120, 70);
  expect(at.x).toBeCloseTo(120, 3);
  expect(at.y).toBeCloseTo(70, 3);
};

describe('fixedSeat, in a browser', () => {
  it('answers a reflected axis as a negative scale from the corner its fixed boxes start at', () => {
    const from = mount(
      '<div data-wzl-theme="x" class="box" style="position: absolute; left: 100px; top: 0; transform: scaleX(-1)">'
        + '<i id="from"></i></div>',
    );
    const seat = fixedSeat(from);
    expect(seat.left).toBeCloseTo(300, 3);
    expect(seat.scale.x).toBeCloseTo(-1, 6);
    expect(seat.scale.y).toBeCloseTo(1, 6);
    expectLands(from);
  });

  it('answers the zoom of a stage that sets no containing block', () => {
    const from = mount('<div data-wzl-theme="x" style="zoom: 2"><i id="from"></i></div>');
    expect(fixedSeat(from).scale.x).toBeCloseTo(2, 6);
    expectLands(from);
  });

  it('seats at the block around a transformed wrapper that draws no box', () => {
    const from = mount(
      '<div style="position: absolute; left: 0; top: 0; transform: translateX(100px)">'
        + '<div style="display: contents; transform: translateX(10px)"><div data-wzl-theme="x"><i id="from"></i></div></div></div>',
    );
    expect(fixedSeat(from)).toMatchObject({ left: 100, top: 0, scale: { x: 1, y: 1 } });
    expectLands(from);
  });

  it('lands where asked inside a size query container', () => {
    expectLands(mount(
      '<div style="position: absolute; left: 150px; top: 20px; container-type: inline-size; width: 300px">'
        + '<div data-wzl-theme="x"><i id="from"></i></div></div>',
    ));
  });

  it('seats on a host outside the shadow root it sits in, under that host\'s transform', () => {
    const from = mount(
      '<div data-wzl-theme="x" id="stage" class="box" '
        + 'style="position: absolute; left: 50px; top: 40px; transform: scale(2); transform-origin: 0 0">'
        + '<span id="shadow"></span></div>',
      '<i id="from"></i>',
    );
    const seat = fixedSeat(from);
    expect(seat.host).toBe(document.getElementById('stage'));
    expect(seat.left).toBeCloseTo(50, 3);
    expect(seat.top).toBeCloseTo(40, 3);
    expect(seat.scale.x).toBeCloseTo(2, 6);
    expectLands(from);
  });
});

describe('fixedSeat, under a rotated or skewed host', () => {
  // Asked from whole-px offsets back: layout snaps `left` and `top` to 1/64px, so a box sent to a client point whose
  // offsets are fractions is drawn up to that far off it, however exact the seat.
  it.each(['rotate(90deg)', 'rotate(30deg) scale(1.5)', 'skewX(20deg)', 'rotate(45deg) scaleX(-1)'])(
    'answers the offsets a fixed box is drawn at a client point from under %s',
    (transform) => {
      const seat = fixedSeat(mount(
        `<div data-wzl-theme="x" class="box" style="position: absolute; left: 150px; top: 80px; transform: ${transform}">`
          + '<i id="from"></i></div>',
      ));
      for (const [left, top] of [[0, 0], [130, 20], [-40, 75]]) {
        const client = drawnAt(seat.host, left, top);
        const local = seat.toLocal(client.x, client.y);
        expect(local.x).toBeCloseTo(left, 3);
        expect(local.y).toBeCloseTo(top, 3);
      }
    },
  );
});

describe('fixedSeat, against the page\'s stylesheets', () => {
  it('lands where asked when a rule moves a host\'s children with !important', () => {
    const from = mount(
      '<style>#h > * { position: relative !important; inset: auto !important; transform: translate(7px, 9px) !important }</style>'
        + '<div data-wzl-theme="x" id="h" class="box" style="position: absolute; left: 40px; top: 30px; transform: scale(2)">'
        + '<i id="from"></i></div>',
    );
    expectLands(from);
  });
});
