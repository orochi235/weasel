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
});
