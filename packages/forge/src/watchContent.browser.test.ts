import { afterEach, expect, it, vi } from 'vitest';
import { watchContent } from './watchContent';

let stop = () => {};
const placed: Element[] = [];
afterEach(() => {
  stop();
  for (const el of placed.splice(0)) el.remove();
});

const frames = async () => {
  for (let i = 0; i < 3; i += 1) await new Promise((done) => requestAnimationFrame(done));
};

function place(html: string): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = 'width: 100px; height: 100px; overflow: auto';
  el.innerHTML = html;
  document.body.append(el);
  placed.push(el);
  return el;
}

/** Watches `el` and lets the observers' first reports go by. */
async function watch(el: Element) {
  const changed = vi.fn();
  stop = watchContent(el, changed);
  await frames();
  changed.mockClear();
  return changed;
}

/** A fixed-size host whose open shadow root holds an image that has not loaded. */
function shadowHost(): { host: HTMLElement; img: HTMLImageElement } {
  const host = document.createElement('div');
  host.style.cssText = 'width: 50px; height: 50px';
  host.attachShadow({ mode: 'open' }).innerHTML = '<div><img alt=""></div>';
  return { host, img: host.shadowRoot!.querySelector('img')! };
}

const load = async (img: HTMLImageElement) => {
  img.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="1000"/>';
  await img.decode();
  await frames();
};

it('hears padding that a stylesheet gives the element, its content box unchanged', async () => {
  const el = place('');
  el.className = 'watch-content-padded';
  const changed = await watch(el);
  const sheet = document.createElement('style');
  sheet.textContent = '.watch-content-padded { padding: 20px }';
  document.head.append(sheet);
  placed.push(sheet);
  await frames();
  expect(changed).toHaveBeenCalled();
});

it('hears an image load and a text change in a shadow root there from the start', async () => {
  const { host, img } = shadowHost();
  const el = place('');
  el.append(host);
  const changed = await watch(el);
  await load(img);
  expect(changed).toHaveBeenCalled();
  changed.mockClear();
  host.shadowRoot!.append('more');
  await frames();
  expect(changed).toHaveBeenCalled();
});

it('hears a shadow root that arrives with an added node, until it is removed', async () => {
  const el = place('');
  const changed = await watch(el);
  const { host, img } = shadowHost();
  const wrap = document.createElement('div');
  wrap.append(host);
  el.append(wrap);
  await frames();
  changed.mockClear();
  await load(img);
  expect(changed).toHaveBeenCalled();
  document.body.append(wrap);
  placed.push(wrap);
  await frames();
  changed.mockClear();
  host.shadowRoot!.append('more');
  img.style.height = '20px';
  await frames();
  expect(changed).not.toHaveBeenCalled();
});

it('hears a font finish loading, and nothing once stopped', async () => {
  const { host } = shadowHost();
  const el = place('<span>text</span>');
  el.append(host);
  const changed = await watch(el);
  document.fonts.dispatchEvent(new Event('loadingdone'));
  expect(changed).toHaveBeenCalledTimes(1);
  stop();
  changed.mockClear();
  document.fonts.dispatchEvent(new Event('loadingdone'));
  host.shadowRoot!.append('more');
  el.style.padding = '9px';
  await frames();
  expect(changed).not.toHaveBeenCalled();
});

it('releases a nested shadow tree moved out of its removed host in the same task', async () => {
  const el = place('');
  const outside = place('');
  const outer = document.createElement('div');
  const shadow = outer.attachShadow({ mode: 'open' });
  const { host, img } = shadowHost();
  shadow.append(host);
  el.append(outer);
  const changed = await watch(el);
  outer.remove();
  outside.append(host);
  await frames();
  changed.mockClear();
  host.shadowRoot!.append('more');
  await load(img);
  expect(changed).not.toHaveBeenCalled();
});
