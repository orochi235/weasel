import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import './cloneSource.browser.test.less';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { requireValue } from '../../testing/require';
import type { LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { type CloneSource, createCloneSource } from './cloneSource';

// Whether a copy lies in the lens as its original lies on the page is layout, a frame's viewport and the top layer: a
// browser's to answer.

const FACTOR = 2;
const SIZE = 200;

const handles: LensSourceHandle<null>[] = [];
afterEach(() => {
  for (const h of handles.splice(0)) h.detach();
  document.body.replaceChildren();
});

function trial(html: string): HTMLElement {
  const body = document.createElement('div');
  body.className = 'lk-trial__body lk-clone-test-trial';
  body.innerHTML = html;
  document.body.append(body);
  return body;
}

const frames = (n: number) =>
  new Promise<void>((done) => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
    step(n);
  });

type Point = { x: number; y: number };

const requestAt = (reticle: Point): LensSourceRequest<null> => ({
  lensId: 'a',
  reticle,
  factor: FACTOR,
  size: { width: SIZE, height: SIZE },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
});

interface Lens {
  slot: HTMLElement;
  reticle: Point;
  source: CloneSource<null>;
  copy(selector: string): HTMLElement;
}

/** A lens aimed at `reticle`, in the page's far corner. */
function lensAt(reticle: Point, root?: string): Lens {
  const layer = document.createElement('div');
  layer.className = 'lk-lens-layer';
  const slot = document.createElement('div');
  slot.className = 'lk-lens-slot lk-clone-test-slot';
  layer.append(slot);
  document.body.append(layer);
  const source = createCloneSource<null>({
    onFrame: (run) => requestAnimationFrame(run),
    ...(root ? { root } : {}),
  });
  handles.push(source.attach(slot, requestAt(reticle)));
  const holder = () => {
    let at: Document | Element = requireValue(slot.querySelector('.lk-lens-copy'));
    const frame = at.querySelector<HTMLIFrameElement>(':scope > .lk-lens-copy__frame');
    if (frame) at = requireValue(frame.contentDocument);
    return at;
  };
  return {
    slot,
    reticle,
    source,
    copy: (selector) => requireValue(holder().querySelector<HTMLElement>(selector)),
  };
}

/** `el`'s box in the page's client px, out through every frame it lies in. */
function pageBox(el: Element): { x: number; y: number; width: number; height: number } {
  const r = el.getBoundingClientRect();
  const frame = el.ownerDocument.defaultView?.frameElement as HTMLIFrameElement | null | undefined;
  if (el.ownerDocument === document || !frame) return r;
  const outer = pageBox(frame);
  const style = getComputedStyle(frame);
  const k = outer.width / frame.offsetWidth;
  const pad = (side: 'Left' | 'Top') => Number.parseFloat(style[`padding${side}`]);
  return {
    x: outer.x + (frame.clientLeft + pad('Left') + r.x) * k,
    y: outer.y + (frame.clientTop + pad('Top') + r.y) * k,
    width: r.width * k,
    height: r.height * k,
  };
}

/** Holds `copied` to where the lens draws `own`: the same way from the lens's center, times the factor, as `own` lies
 *  from the reticle. */
function expectShown(lens: Lens, own: Element, copied: Element): void {
  const from = pageBox(own);
  const to = pageBox(copied);
  const slot = lens.slot.getBoundingClientRect();
  const want = {
    x: slot.left + SIZE / 2 + (from.x - lens.reticle.x) * FACTOR,
    y: slot.top + SIZE / 2 + (from.y - lens.reticle.y) * FACTOR,
    width: from.width * FACTOR,
    height: from.height * FACTOR,
  };
  expect(from.width).toBeGreaterThan(0);
  for (const key of ['x', 'y', 'width', 'height'] as const)
    expect(to[key], `${key} of ${copied.className}`).toBeCloseTo(want[key], 0);
}

/** Loads `html` into the frame `selector` names and answers its document. */
async function load(frame: HTMLIFrameElement, html: string): Promise<Document> {
  const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
  frame.srcdoc = `<!doctype html><style>body { margin: 0 }</style>${html}`;
  await loaded;
  return requireValue(frame.contentDocument);
}

const FLOATS = '<b class="a" style="float:left;width:60px;height:20px"></b>'.repeat(5);

test('copies a padded frame at its viewport, so its content wraps as it does there', async () => {
  const body = trial('<iframe class="lk-clone-test-frame lk-clone-test-padded"></iframe>');
  const doc = await load(
    requireValue(body.querySelector('iframe')),
    `${FLOATS}<i class="last"></i>`,
  );
  const last = requireValue([...doc.querySelectorAll('.a')].at(-1));
  const lens = lensAt({ x: 80, y: 60 });
  await frames(3);
  const copied = lens.copy('.last').ownerDocument.querySelectorAll('.a');
  expectShown(lens, last, requireValue([...copied].at(-1)));
});

test('stays on a frame that moves as it resizes', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const frame = requireValue(body.querySelector('iframe'));
  const doc = await load(frame, FLOATS);
  const lens = lensAt({ x: 100, y: 60 });
  await frames(3);
  frame.style.marginLeft = '40px';
  frame.style.width = '160px';
  await frames(3);
  expectShown(lens, requireValue(doc.querySelector('.a')), lens.copy('.a'));
});

test('hands over to what lies under the reticle once a resized frame has left it', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const frame = requireValue(body.querySelector('iframe'));
  await load(frame, FLOATS);
  const lens = lensAt({ x: 60, y: 60 });
  await frames(3);
  frame.style.marginLeft = '100px';
  frame.style.width = '160px';
  await frames(3);
  expectShown(lens, body, lens.copy('.lk-trial__body'));
});

test('stays on a frame inside a frame that moves as it resizes', async () => {
  const body = trial('<iframe class="lk-clone-test-frame lk-clone-test-padded"></iframe>');
  const outer = requireValue(body.querySelector('iframe'));
  const between = await load(
    outer,
    '<iframe style="display:block;margin:10px auto;width:120px;height:90px;border:0"></iframe>',
  );
  const doc = await load(requireValue(between.querySelector('iframe')), FLOATS);
  const lens = lensAt({ x: 130, y: 80 });
  await frames(3);
  expectShown(lens, requireValue(doc.querySelector('.a')), lens.copy('.a'));
  outer.style.width = '200px';
  await frames(3);
  expectShown(lens, requireValue(doc.querySelector('.a')), lens.copy('.a'));
});

test('copies a root that places, scales and limits its own box once, not twice', async () => {
  const body = trial(FLOATS);
  body.style.cssText =
    'margin:10px;transform:scale(1.5);transform-origin:0 0;max-width:20%;min-height:210px';
  const lens = lensAt({ x: 90, y: 90 });
  await frames(3);
  expectShown(lens, body, lens.copy('.lk-trial__body'));
  expectShown(lens, requireValue(body.querySelector('.a')), lens.copy('.a'));
});

test.each(['svg', '.dot'])('shows an inline SVG its root selector matches as %s', async (root) => {
  const body = trial(
    '<svg viewBox="0 0 50 25" width="200" height="100"><rect class="dot" x="10" y="5" width="8" height="6"/></svg>',
  );
  body.style.zoom = '1.25';
  const dot = requireValue(body.querySelector('.dot'));
  const r = dot.getBoundingClientRect();
  const lens = lensAt({ x: r.left + 5, y: r.top + 5 }, root);
  await frames(3);
  expectShown(lens, dot, lens.copy('.dot'));
});

/** Aims a lens at the middle of `own`. */
function lensOn(own: Element, root?: string): Lens {
  const r = pageBox(own);
  return lensAt({ x: r.x + r.width / 2, y: r.y + r.height / 2 }, root);
}

const popoverIn = (body: Element) => requireValue(body.querySelector<HTMLElement>('.pop'));

test.each([
  ['a popover the browser centers', '<div popover class="pop">tip</div>'],
  [
    'a popover its author offsets',
    '<div popover class="pop" style="inset:auto;margin:0;left:140px;top:260px">tip</div>',
  ],
  ['a dialog shown as a popover', '<dialog popover class="pop">tip</dialog>'],
  [
    'a popover in a part of the trial that is transformed and scrolled',
    '<div style="transform:translate(30px,20px) scale(0.5);overflow:auto;height:60px"><div popover class="pop">tip</div></div>',
  ],
  [
    'a popover its author fades and slides in',
    `<style>
      .pop { opacity: 0; translate: 0 40px; }
      .pop:popover-open { opacity: 1; translate: 0 10px; }
      .pop:not(:popover-open) { display: none !important; }
    </style><div popover class="pop">tip</div>`,
  ],
])('shows %s where the page does, and not once it closes', async (_, html) => {
  const body = trial(html);
  const own = popoverIn(body);
  own.showPopover();
  const lens = lensOn(own);
  await frames(3);
  const copied = lens.copy('.pop');
  expectShown(lens, own, copied);
  expect(getComputedStyle(copied).opacity).toBe('1');
  own.hidePopover();
  await frames(4);
  expect(lens.copy('.pop').getBoundingClientRect().width).toBe(0);
});

test('shows a popover opened under a lens already up, in a zoomed trial, and keeps it there as the page scrolls', async () => {
  const body = trial('<div popover class="pop">tip</div>');
  body.style.transform = 'scale(1.5)';
  body.style.transformOrigin = '0 0';
  const tall = document.body.appendChild(document.createElement('div'));
  tall.style.height = '4000px';
  const own = popoverIn(body);
  const lens = lensAt({ x: 60, y: 60 });
  own.showPopover();
  await frames(4);
  expectShown(lens, own, lens.copy('.pop'));
  window.scrollTo(0, 25);
  lens.source.remeasure();
  expectShown(lens, own, lens.copy('.pop'));
  window.scrollTo(0, 0);
});

test('shows a modal dialog where the page does', async () => {
  const body = trial('<dialog class="pop">are you sure?</dialog>');
  const own = popoverIn(body) as HTMLDialogElement;
  own.showModal();
  const lens = lensOn(own);
  await frames(3);
  expectShown(lens, own, lens.copy('.pop'));
  own.close();
  await frames(4);
  expect(lens.copy('.pop').getBoundingClientRect().width).toBe(0);
});

test('shows a popover inside a framed trial where its frame does', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const doc = await load(
    requireValue(body.querySelector('iframe')),
    '<div popover class="pop" style="width:50px;height:30px">tip</div>',
  );
  const own = popoverIn(doc.body);
  own.showPopover();
  const lens = lensAt({ x: 100, y: 100 });
  await frames(3);
  expectShown(lens, own, lens.copy('.pop'));
});

test('keeps a framed modal in the native top layer and draws its backdrop', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const doc = await load(
    requireValue(body.querySelector('iframe')),
    '<style>dialog::backdrop { background: rgb(12, 34, 56) }</style><dialog class="pop">modal</dialog>',
  );
  const modal = popoverIn(doc.body) as HTMLDialogElement;
  modal.showModal();
  const lens = lensAt({ x: 100, y: 100 });
  await frames(3);
  const copy = lens.copy('.pop');
  expect(copy.matches(':modal')).toBe(true);
  expect(copy.ownerDocument.defaultView?.getComputedStyle(copy, '::backdrop').backgroundColor).toBe(
    'rgb(12, 34, 56)',
  );
  modal.close();
  await frames(3);
  expect(lens.copy('.pop').matches(':modal')).toBe(false);
  expect(lens.copy('[data-lk-copy-top], body').localName).toBe('body');
});

test('copies initially open pointer-transparent popovers in their paint order', async () => {
  const body = trial(`
    <style>.pop { pointer-events: none; inset: 50px auto auto 50px; margin: 0; width: 120px; }</style>
    <div popover="manual" class="pop top">front</div>
    <div popover="manual" class="pop bottom">back</div>
  `);
  requireValue(body.querySelector<HTMLElement>('.bottom')).showPopover();
  requireValue(body.querySelector<HTMLElement>('.top')).showPopover();
  const lens = lensAt({ x: 100, y: 100 });
  await frames(3);
  expect(lens.copy('[data-lk-copy-top]').lastElementChild?.querySelector('.top')).toBe(
    lens.copy('.top'),
  );
});

test('copies a framed document’s live inline and adopted stylesheet rules', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const doc = await load(
    requireValue(body.querySelector('iframe')),
    '<style></style><p class="target">text</p>',
  );
  requireValue(doc.querySelector('style')?.sheet).insertRule('.target { color: rgb(12, 34, 56) }');
  const view = requireValue(doc.defaultView) as Window & typeof globalThis;
  const adopted = new view.CSSStyleSheet();
  adopted.replaceSync('.target { background: rgb(65, 43, 21) }');
  doc.adoptedStyleSheets = [adopted];
  const lens = lensAt({ x: 100, y: 100 });
  await frames(3);
  const copy = lens.copy('.target');
  const style = requireValue(copy.ownerDocument.defaultView).getComputedStyle(copy);
  expect(style.color).toBe('rgb(12, 34, 56)');
  expect(style.backgroundColor).toBe('rgb(65, 43, 21)');
});

test('mirrors a nested open shadow tree and its changes inside a framed trial', async () => {
  const body = trial('<iframe class="lk-clone-test-frame"></iframe>');
  const doc = await load(requireValue(body.querySelector('iframe')), '<div class="host"></div>');
  const host = requireValue(doc.querySelector('.host'));
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<div class="nested"></div>';
  const nested = requireValue(shadow.querySelector('.nested')).attachShadow({ mode: 'open' });
  const view = requireValue(doc.defaultView) as Window & typeof globalThis;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync('span { color: rgb(12, 34, 56); }');
  nested.adoptedStyleSheets = [sheet];
  nested.innerHTML = '<span>inside</span>';
  const lens = lensOn(requireValue(nested.querySelector('span')));
  const copied = () =>
    lens.copy('.host').shadowRoot?.querySelector('.nested')?.shadowRoot?.querySelector('span');
  await frames(3);
  expect(copied()?.textContent).toBe('inside');
  const span = requireValue(copied());
  expect(span.ownerDocument.defaultView?.getComputedStyle(span).color).toBe('rgb(12, 34, 56)');
  requireValue(nested.querySelector('span')).textContent = 'changed';
  await frames(4);
  expect(copied()?.textContent).toBe('changed');
});

test('lifts overlapping popovers out of rotated, clipping, and stacked ancestors in opening order', async () => {
  // A hit test answers nothing outside the window, and the lens lies 500px across.
  await page.viewport(900, 600);
  const body = trial(`
    <style>
      .lifted-pop { inset: auto; margin: 0; left: 45px; top: 55px; width: 100px; height: 50px; }
    </style>
    <div class="clip" style="transform:rotate(90deg); overflow:hidden; width:30px; height:20px">
      <div popover="manual" class="lifted-pop pop-first">first in markup</div>
    </div>
    <div style="position:relative;z-index:10">
      <div popover="manual" class="lifted-pop pop-second">second in markup</div>
    </div>
  `);
  const first = requireValue(body.querySelector<HTMLElement>('.pop-first'));
  const second = requireValue(body.querySelector<HTMLElement>('.pop-second'));
  const lens = lensAt({ x: 90, y: 80 });
  second.showPopover();
  first.showPopover();
  await frames(4);
  const box = lens.copy('.pop-first').closest('.lk-lens-copy') as HTMLElement;
  box.inert = false;
  const copiedFirst = lens.copy('.pop-first');
  const copiedSecond = lens.copy('.pop-second');
  copiedFirst.style.pointerEvents = 'auto';
  copiedSecond.style.pointerEvents = 'auto';
  expectShown(lens, first, copiedFirst);
  const at = copiedFirst.getBoundingClientRect();
  const hit = () => document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
  expect(hit()).toBe(copiedFirst);
  first.hidePopover();
  await frames(4);
  expect(hit()).toBe(copiedSecond);
  expect(lens.copy('.pop-first').parentElement?.className).toBe('clip');
});

const COVERED = `
  <div style="position:fixed;inset:0;z-index:2147483647">cover</div>
  <div popover class="pop" style="inset:auto;margin:0;left:60px;top:60px;width:50px;height:30px">tip</div>`;

test.each(['a trial', 'a framed trial'])(
  'draws a popover over the highest z-index in %s',
  async (kind) => {
    await page.viewport(900, 600);
    const framed = kind === 'a framed trial';
    const body = trial(framed ? '<iframe class="lk-clone-test-frame"></iframe>' : COVERED);
    const own = popoverIn(
      framed ? (await load(requireValue(body.querySelector('iframe')), COVERED)).body : body,
    );
    own.showPopover();
    const lens = lensAt({ x: 100, y: 100 });
    await frames(3);
    const copied = lens.copy('.pop');
    expectShown(lens, own, copied);
    requireValue(lens.slot.querySelector<HTMLElement>('.lk-lens-copy')).inert = false;
    for (let el: HTMLElement | null = copied; el; el = el.parentElement)
      el.style.setProperty('pointer-events', 'auto', 'important');
    const doc = copied.ownerDocument;
    const cover = requireValue(
      doc.querySelector<HTMLElement>(
        '.lk-lens-copy [style*="2147483647"], body > [style*="2147483647"]',
      ),
    );
    cover.style.pointerEvents = 'auto';
    const r = copied.getBoundingClientRect();
    const stack = doc.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(stack).toContain(cover);
    expect(stack.indexOf(copied)).toBeLessThan(stack.indexOf(cover));
    expect(stack).toContain(copied);
  },
);
