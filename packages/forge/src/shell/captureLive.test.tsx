import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureHost } from './storyMarks';

const parse = (markup: string) => new DOMParser().parseFromString(markup, 'image/svg+xml');

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Marks `img` decoded at `width × height`, as jsdom never decodes one. */
function decoded(img: HTMLImageElement, width: number, height: number) {
  Object.defineProperty(img, 'complete', { configurable: true, value: true });
  Object.defineProperty(img, 'naturalWidth', { configurable: true, value: width });
  Object.defineProperty(img, 'naturalHeight', { configurable: true, value: height });
}

function hostOf(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  hosts.push(host);
  return host;
}

describe('a story capture of live control state', () => {
  it('leaves out a password its markup gave, and one a field holds since its type became password', async () => {
    const host = hostOf('<input type="password" value="markup-secret"><input type="text" value="was-text">');
    host.querySelectorAll('input')[1]!.type = 'password';
    const markup = (await captureHost(host)).markup;
    expect(markup).not.toContain('markup-secret');
    expect(markup).not.toContain('was-text');
  });

  it('preserves authored border edges on a scrolled input', async () => {
    const host = hostOf('<input style="appearance:auto;border:2px inset;border-bottom:4px solid red">');
    host.querySelector('input')!.scrollLeft = 20;
    const copy = parse((await captureHost(host)).markup).getElementsByTagName('fg-control')[0];
    expect(copy?.getAttribute('style')).toContain('border-bottom: 4px solid');
  });

  it('keeps a single select with nothing picked blank, which markup alone would show at its first option', async () => {
    const host = hostOf('<select><option>a</option><option>b</option></select><select><option>c</option></select>');
    host.querySelector('select')!.selectedIndex = -1;
    const doc = parse((await captureHost(host)).markup);
    const [cleared, picked] = Array.from(doc.getElementsByTagName('select'));
    const blank = cleared?.getElementsByTagName('option')[0];
    expect([blank?.hasAttribute('selected'), blank?.hasAttribute('hidden'), blank?.textContent]).toEqual([true, true, '']);
    expect(picked?.getElementsByTagName('option')).toHaveLength(1);
  });

  it('leaves how a mixed checkbox looks to one the story draws', async () => {
    const host = hostOf('<input type="checkbox" style="appearance: none"><input type="checkbox">');
    host.querySelector('input')!.indeterminate = true;
    const [mixed] = Array.from(parse((await captureHost(host)).markup).getElementsByTagName('input'));
    expect(mixed?.getAttribute('style')).toContain('appearance: none');
    expect(mixed?.getAttribute('style')).not.toContain('linear-gradient');
  });

  it('embeds each decoded image by its pixels, since an SVG drawn as an image loads no URL', async () => {
    const host = hostOf(
      '<picture><source srcset="/wide.png"><img class="photo" src="/photo.png" srcset="/photo@2x.png 2x" sizes="10vw"></picture>' +
        '<img class="foreign" src="https://elsewhere.test/a.png"><img class="loading" src="/later.png">',
    );
    const [photo, foreign] = host.querySelectorAll('img');
    decoded(photo!, 40, 20);
    decoded(foreign!, 10, 10);
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('blocked')));
    const drawn: unknown[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: (image: unknown) => drawn.push(image),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
      if (drawn.at(-1) === foreign) throw new DOMException('tainted', 'SecurityError');
      return 'data:image/png;base64,PHOTO';
    });
    const doc = parse((await captureHost(host)).markup);
    const [copy, foreignCopy, loading] = Array.from(doc.getElementsByTagName('img'));
    expect(copy?.getAttribute('src')).toBe('data:image/png;base64,PHOTO');
    expect([copy?.hasAttribute('srcset'), copy?.hasAttribute('sizes')]).toEqual([false, false]);
    expect(doc.getElementsByTagName('source')).toHaveLength(0);
    expect(foreignCopy?.getAttribute('src')).toBe('https://elsewhere.test/a.png');
    expect(loading?.getAttribute('src')).toBe(new URL('/later.png', location.href).href);
    expect(photo!.getAttribute('src')).toBe('/photo.png');
  });
});

it('keeps radio selections independent when separate shadow roots are flattened', async () => {
  const host = hostOf('<div></div><div></div>');
  for (const child of host.children) {
    child.attachShadow({ mode: 'open' }).innerHTML = '<input type="radio" name="choice" checked><input type="radio" name="choice">';
  }
  const copy = parse((await captureHost(host)).markup);
  const reparsed = document.createElement('div');
  reparsed.innerHTML = Array.from(copy.querySelectorAll('input'), (radio) => radio.outerHTML).join('');
  expect(Array.from(reparsed.querySelectorAll('input'), (radio) => [radio.name, radio.checked])).toEqual([
    ['', true], ['', false], ['', true], ['', false],
  ]);
});

it('preserves a mixed checkbox’s content-box padding and border', async () => {
  const host = hostOf('<input type="checkbox" style="appearance:auto;box-sizing:content-box;width:20px;height:20px;padding:4px;border:2px solid">');
  host.querySelector('input')!.indeterminate = true;
  const copy = parse((await captureHost(host)).markup).querySelector('input')!;
  expect(copy.getAttribute('style')).toContain('box-sizing: content-box');
  expect(copy.getAttribute('style')).toContain('padding-top: 4px');
  expect(copy.getAttribute('style')).toContain('border-top-width: 2px');
});
