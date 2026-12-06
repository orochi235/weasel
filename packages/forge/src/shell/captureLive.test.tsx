import { afterEach, describe, expect, it } from 'vitest';
import { captureHost } from './storyMarks';

const parse = (markup: string) => new DOMParser().parseFromString(markup, 'image/svg+xml');

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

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

  it("keeps a checkbox's mixed state, for the story's :indeterminate rules and as the platform draws it", () => {
    const sheet = document.createElement('style');
    sheet.textContent = 'input:indeterminate { outline: 2px solid red; }';
    const host = hostOf('<input type="checkbox"><input type="checkbox">');
    host.append(sheet);
    host.querySelector('input')!.indeterminate = true;
    const doc = parse(captureHost(host).markup);
    const [mixed, plain] = Array.from(doc.getElementsByTagName('input'));
    expect(mixed?.getAttribute('data-fg-indeterminate')).toBe('native');
    expect(plain?.hasAttribute('data-fg-indeterminate')).toBe(false);
    const css = doc.getElementsByTagName('style')[0]?.textContent ?? '';
    expect(css).toContain('input:is(:indeterminate, [data-fg-indeterminate])');
    expect(css).toContain(":where([data-fg-indeterminate='native'])");
  });
});
