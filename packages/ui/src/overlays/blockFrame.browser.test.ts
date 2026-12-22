import { afterEach, expect, it } from 'vitest';
import { blockFrame, clientToBlock, containingBlock } from './blockFrame';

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

it('keeps an unzoomed border and scroll correction for a zoomed overlay', () => {
  const host = hostWith('position: relative; border: 20px solid; overflow: auto; width: 80px; height: 80px');
  const content = document.createElement('div');
  content.style.width = '200px';
  const child = document.createElement('div');
  child.style.cssText = 'position: absolute; zoom: 2; top: 0; left: 0';
  host.append(content, child);
  host.scrollLeft = 10;
  const { x, y } = child.getBoundingClientRect();
  expect(clientToBlock({ x, y }, blockFrame(host, child))).toEqual({ x: 0, y: 0 });
});
