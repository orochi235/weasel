import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import './LensOverlay.browser.test.less';
import { afterEach, expect, test } from 'vitest';
import { requireValue } from '../../testing/require';
import { elementsBeneath, probeUnderLens } from '../regions/probeUnderLens';

afterEach(() => {
  document.body.replaceChildren();
});

function el(tag: string, className: string, parent: Element): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

test('a round lens keeps its unavailable reason inside the circle', () => {
  const interior = el('div', 'lk-lens-interior', document.body);
  interior.dataset.shape = 'circle';
  for (const [k, v] of Object.entries({
    '--lk-lens-x': '0px',
    '--lk-lens-y': '0px',
    '--lk-lens-w': '160px',
    '--lk-lens-h': '160px',
    '--lk-lens-rim-in': '2px',
  }))
    interior.style.setProperty(k, v);
  const reason = el('div', 'lk-lens-reason', el('div', 'lk-lens-notes', interior));
  reason.textContent = 'Pixels unavailable: needs Playwright';
  const box = interior.getBoundingClientRect();
  const r = reason.getBoundingClientRect();
  const radius = box.width / 2 - 2;
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  for (const [x, y] of [
    [r.left, r.top],
    [r.right, r.top],
    [r.left, r.bottom],
    [r.right, r.bottom],
  ] as const)
    expect(Math.hypot(x - cx, y - cy), `corner ${x},${y}`).toBeLessThanOrEqual(radius);
});

test("a clone's copy of a padded, bordered, margined root is exactly the root's border box", () => {
  const box = el('div', 'lk-lens-copy', document.body);
  for (const [k, v] of Object.entries({
    '--lk-copy-w': '134px',
    '--lk-copy-h': '134px',
    '--lk-copy-x': '0px',
    '--lk-copy-y': '0px',
    '--lk-copy-kx': '1',
    '--lk-copy-ky': '1',
  }))
    box.style.setProperty(k, v);
  const copy = el('div', 'lk-lens-test-padded-root', box);
  const outer = box.getBoundingClientRect();
  const inner = copy.getBoundingClientRect();
  expect([inner.left, inner.top, inner.width, inner.height]).toEqual([
    outer.left,
    outer.top,
    134,
    134,
  ]);
});

/** A lens layer over `under`, its one lens a 160px square at the page's corner, with the hit box a mounted lens has. */
function lensOver(under: Element) {
  const layer = el('div', 'lk-lens-layer', document.body);
  const interior = el('div', 'lk-lens-interior', layer);
  const hit = el('div', 'lk-lens-hit', el('div', 'lk-lens-input', layer));
  for (const node of [interior, hit])
    for (const [k, v] of Object.entries({
      '--lk-lens-x': '0px',
      '--lk-lens-y': '0px',
      '--lk-lens-w': '160px',
      '--lk-lens-h': '160px',
      '--lk-lens-rim-in': '2px',
    }))
      node.style.setProperty(k, v);
  const slot = el('div', 'lk-lens-slot', interior);
  const box = interior.getBoundingClientRect();
  const center = { x: box.left + 80, y: box.top + 80 };
  expect(under.contains(document.elementFromPoint(center.x, center.y))).toBe(false);
  return { interior, slot, center };
}

const floor = () => el('div', 'lk-lens-test-floor', document.body);

test("an interior probe at a Split lens's center lands on what the lens shows, not its seam, grid or hit box", () => {
  const { interior, slot, center } = lensOver(floor());
  slot.dataset.view = 'split';
  slot.style.setProperty('--lk-lens-seam', '80px');
  const shown = el('div', 'lk-lens-test-shown', el('div', 'lk-lens-side', slot));
  requireValue(shown.parentElement).dataset.side = 'compared';
  el('canvas', 'lk-lens-grid', slot);
  el('div', 'lk-lens-seam', slot);
  const hit = probeUnderLens(interior, 'interior', () =>
    document.elementFromPoint(center.x, center.y),
  );
  expect(hit).toBe(shown);
});

test('a beneath probe passes a control in a slot that takes the pointer by its own style', () => {
  const under = floor();
  const { interior, slot, center } = lensOver(under);
  el('button', 'lk-lens-test-control', slot).style.pointerEvents = 'auto';
  const hit = probeUnderLens(interior, 'beneath', () =>
    document.elementFromPoint(center.x, center.y),
  );
  expect(hit).toBe(under);
});

test("what lies beneath a lens leaves out a control in a slot's shadow root", () => {
  const under = floor();
  const { interior, slot, center } = lensOver(under);
  const shadow = el('div', 'lk-lens-test-shown', slot).attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<button style="position:absolute;inset:0;pointer-events:auto !important">x</button>';
  expect(elementsBeneath(interior, document, center)[0]).toBe(under);
});
