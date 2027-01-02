import { afterEach, expect, it, vi } from 'vitest';
import { realRect } from './blockFrame';
import { boundaryInFrame, frameBoundary, holdOverlayFrame, overlayFrameFor, targetInFrame } from './overlayFrame';

const hosts: Element[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

function attach(css: string, parent: Element = document.body): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = css;
  parent.append(el);
  hosts.push(el);
  return el;
}

function placement(host: HTMLElement, target: HTMLElement) {
  const frame = overlayFrameFor(host)!;
  const release = holdOverlayFrame(host, frame);
  try {
    const rect = targetInFrame(target.getBoundingClientRect(), target, frame);
    return { rect, client: realRect(frame), bounds: frameBoundary(frame).getBoundingClientRect() };
  } finally {
    release();
  }
}

it('preserves the padding box and trigger dimensions in a shared rotation', () => {
  const host = attach('position:absolute;left:160px;top:120px;width:200px;height:200px;transform:rotate(30deg);overflow:hidden');
  const trigger = attach('position:absolute;left:40px;top:70px;width:100px;height:30px', host);
  const { bounds, rect } = placement(host, trigger);
  expect(bounds.width).toBeCloseTo(200, 0);
  expect(bounds.height).toBeCloseTo(200, 0);
  expect(rect.x).toBeCloseTo(40, 0);
  expect(rect.y).toBeCloseTo(70, 0);
  expect(rect.width).toBeCloseTo(100, 0);
  expect(rect.height).toBeCloseTo(30, 0);
});

it('keeps the frame inside an upright clip and around its rotated trigger', () => {
  const clip = attach('position:absolute;left:135px;top:115px;width:240px;height:240px;overflow:hidden');
  const host = attach('position:absolute;inset:0;transform:rotate(30deg)', clip);
  const trigger = attach('position:absolute;left:80px;top:100px;width:80px;height:40px', host);
  const { rect, client, bounds } = placement(host, trigger);
  const container = realRect(clip);
  expect(client.left).toBeGreaterThanOrEqual(container.left - 0.1);
  expect(client.right).toBeLessThanOrEqual(container.right + 0.1);
  expect(client.top).toBeGreaterThanOrEqual(container.top - 0.1);
  expect(client.bottom).toBeLessThanOrEqual(container.bottom + 0.1);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(bounds.width);
  expect(rect.top).toBeGreaterThanOrEqual(0);
  expect(rect.bottom).toBeLessThanOrEqual(bounds.height);
  expect(bounds.width * bounds.height).toBeGreaterThan(30_000);
});

it('keeps the frame at the layout viewport and bounds placement by the panned visual viewport', () => {
  vi.stubGlobal('visualViewport', { scale: 2, offsetLeft: 32, offsetTop: 20, width: 200, height: 160 });
  try {
    const host = attach('position: relative');
    const trigger = attach('width: 20px; height: 20px', host);
    const { client, bounds } = placement(host, trigger);
    expect(client.width).toBe(document.documentElement.clientWidth);
    expect(bounds.x).toBeCloseTo(32);
    expect(bounds.y).toBeCloseTo(20);
    expect(bounds.width).toBeCloseTo(200);
    expect(bounds.height).toBeCloseTo(160);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(['hidden', 'visible'])('checks clipping by a transformed body with root overflow %s', (overflow) => {
  const root = document.documentElement;
  const body = document.body;
  const previousRoot = root.style.cssText;
  const previousBody = body.style.cssText;
  try {
    root.style.overflow = overflow;
    body.style.cssText = 'height:100px!important; min-height:0!important; margin:0; transform:translateZ(0); overflow:hidden';
    const trigger = attach('width:20px;height:20px');
    const { bounds } = placement(body, trigger);
    expect(bounds.height).toBeCloseTo(overflow === 'hidden' ? 100 : root.clientHeight);
  } finally {
    root.style.cssText = previousRoot;
    body.style.cssText = previousBody;
  }
});

it('encodes a fixed custom boundary for the absolute stand-in on a scrolled page', () => {
  const root = document.documentElement;
  const scroll = vi.spyOn(root, 'scrollTop', 'get').mockReturnValue(100);
  const host = attach('position:relative');
  const trigger = attach('position:fixed;top:60px;width:20px;height:20px', host);
  const boundary = attach('position:fixed;top:60px;width:100px;height:120px');
  const frame = overlayFrameFor(host)!;
  const release = holdOverlayFrame(host, frame, boundary);
  try {
    const target = targetInFrame(trigger.getBoundingClientRect(), trigger, frame);
    const standIn = boundaryInFrame(boundary, frame);
    expect(standIn.getBoundingClientRect().top + 100).toBeCloseTo(target.top);
  } finally {
    release();
    scroll.mockRestore();
  }
});
