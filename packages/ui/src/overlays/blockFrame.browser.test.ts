import { afterEach, expect, it } from 'vitest';
import { containingBlock } from './blockFrame';

const hosts: HTMLElement[] = [];
function hostWith(css: string): HTMLElement {
  const host = document.createElement('div');
  host.style.cssText = css;
  document.body.append(host);
  hosts.push(host);
  return host;
}

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

it('finds the absolute containing block through a static zoom wrapper', () => {
  const host = hostWith('position: relative');
  const wrapper = document.createElement('div');
  wrapper.style.zoom = '2';
  const child = document.createElement('div');
  child.style.position = 'absolute';
  wrapper.append(child);
  host.append(wrapper);
  expect(containingBlock(child)).toBe(host);
});
