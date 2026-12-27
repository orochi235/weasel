import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureHost } from './storyMarks';

const parse = (markup: string) => new DOMParser().parseFromString(markup, 'image/svg+xml');

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
  vi.restoreAllMocks();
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
  it('leaves out a password its markup gave, and one a field holds since its type became password', () => {
    const host = hostOf('<input type="password" value="markup-secret"><input type="text" value="was-text">');
    host.querySelectorAll('input')[1]!.type = 'password';
    const markup = captureHost(host).markup;
    expect(markup).not.toContain('markup-secret');
    expect(markup).not.toContain('was-text');
  });

  it('keeps a single select with nothing picked blank, which markup alone would show at its first option', () => {
    const host = hostOf('<select><option>a</option><option>b</option></select><select><option>c</option></select>');
    host.querySelector('select')!.selectedIndex = -1;
    const doc = parse(captureHost(host).markup);
    const [cleared, picked] = Array.from(doc.getElementsByTagName('select'));
    const blank = cleared?.getElementsByTagName('option')[0];
    expect([blank?.hasAttribute('selected'), blank?.hasAttribute('hidden'), blank?.textContent]).toEqual([true, true, '']);
    expect(picked?.getElementsByTagName('option')).toHaveLength(1);
  });

  it("marks a mixed checkbox for the story's :indeterminate rules, and leaves how it looks to one the story draws", () => {
    const sheet = document.createElement('style');
    sheet.textContent = 'input:indeterminate { outline: 2px solid red; }';
    const host = hostOf('<input type="checkbox" style="appearance: none"><input type="checkbox">');
    host.append(sheet);
    host.querySelector('input')!.indeterminate = true;
    const doc = parse(captureHost(host).markup);
    const [mixed, plain] = Array.from(doc.getElementsByTagName('input'));
    expect(mixed?.getAttribute('data-fg-indeterminate')).toBe('');
    expect(mixed?.getAttribute('style')).toBe('appearance: none');
    expect(plain?.hasAttribute('data-fg-indeterminate')).toBe(false);
    const css = Array.from(doc.getElementsByTagName('style'), (sheet) => sheet.textContent).join('\n');
    expect(css).toContain('input:is(:indeterminate, [data-fg-indeterminate])');
  });

  it('embeds each decoded image by its pixels, since an SVG drawn as an image loads no URL', () => {
    const host = hostOf(
      '<picture><source srcset="/wide.png"><img class="photo" src="/photo.png" srcset="/photo@2x.png 2x" sizes="10vw"></picture>' +
        '<img class="foreign" src="https://elsewhere.test/a.png"><img class="loading" src="/later.png">',
    );
    const [photo, foreign] = host.querySelectorAll('img');
    decoded(photo!, 40, 20);
    decoded(foreign!, 10, 10);
    const drawn: unknown[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: (image: unknown) => drawn.push(image),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
      if (drawn.at(-1) === foreign) throw new DOMException('tainted', 'SecurityError');
      return 'data:image/png;base64,PHOTO';
    });
    const doc = parse(captureHost(host).markup);
    const [copy, foreignCopy, loading] = Array.from(doc.getElementsByTagName('img'));
    expect(copy?.getAttribute('src')).toBe('data:image/png;base64,PHOTO');
    expect([copy?.hasAttribute('srcset'), copy?.hasAttribute('sizes')]).toEqual([false, false]);
    expect(doc.getElementsByTagName('source')).toHaveLength(0);
    expect(foreignCopy?.getAttribute('src')).toBe('https://elsewhere.test/a.png');
    expect(loading?.getAttribute('src')).toBe('/later.png');
    expect(photo!.getAttribute('src')).toBe('/photo.png');
  });
});

describe('a story capture of the rules the live window applies', () => {
  it('keeps a sheet or rule whose media hold, under @media all, and leaves out one whose media do not', () => {
    const holds = new Set(['(prefers-color-scheme: dark)', '(min-width: 600px)']);
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: holds.has(query) }));
    const sheets = [
      ['print', '.fg-t-print{color:red}'],
      ['(prefers-color-scheme: dark)', '.fg-t-dark{color:black}'],
      ['', '@media (max-width: 599px){.fg-t-narrow{color:red}}@media (min-width: 600px){.fg-t-wide{color:blue}}'],
    ].map(([media, css]) => {
      const sheet = document.createElement('style');
      if (media) sheet.setAttribute('media', media);
      sheet.textContent = css!;
      document.head.append(sheet);
      return sheet;
    });
    try {
      const markup = captureHost(hostOf('<p>x</p>')).markup;
      expect(markup).not.toContain('fg-t-print');
      expect(markup).toContain('fg-t-dark');
      expect(markup).not.toContain('fg-t-narrow');
      expect(markup).toMatch(/@media all\s*\{\s*\.fg-t-wide/);
    } finally {
      for (const sheet of sheets) sheet.remove();
      vi.unstubAllGlobals();
    }
  });
});
