import { inertOutside } from '@weasel-js/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { liftStack, opensLightbox } from './modal';

// jsdom has no popover support: track the top layer here, in show order.
const topLayer: HTMLElement[] = [];
const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
const originalMatches = Element.prototype.matches;

beforeEach(() => {
  proto.showPopover = function (this: HTMLElement) {
    if (!this.isConnected) throw new DOMException('not connected', 'InvalidStateError');
    if (!topLayer.includes(this)) topLayer.push(this);
  };
  proto.hidePopover = function (this: HTMLElement) {
    topLayer.splice(topLayer.indexOf(this), 1);
  };
  Element.prototype.matches = function (this: Element, selector: string) {
    if (selector === ':popover-open') return topLayer.includes(this as HTMLElement);
    return originalMatches.call(this, selector);
  } as typeof originalMatches;
});

afterEach(() => {
  delete proto.showPopover;
  delete proto.hidePopover;
  Element.prototype.matches = originalMatches;
  topLayer.length = 0;
  document.body.replaceChildren();
});

function attached(): HTMLElement {
  return document.body.appendChild(document.createElement('div'));
}

describe('liftStack', () => {
  it('skips a detached member and lifts the rest', () => {
    const stale = document.createElement('div');
    const self = attached();
    const undo = liftStack([stale, self], self);
    expect(topLayer).toEqual([self]);
    expect(stale.hasAttribute('popover')).toBe(false);
    expect(self.hasAttribute('data-lk-lightbox-scrim')).toBe(true);
    undo();
    expect(topLayer).toEqual([]);
  });

  it('undoes what it lifted before a member that throws, then rethrows', () => {
    const below = attached();
    const self = attached();
    const failing = attached();
    failing.showPopover = () => {
      throw new Error('refused');
    };
    expect(() => liftStack([below, self, failing], self)).toThrow('refused');
    expect(topLayer).toEqual([]);
    for (const el of [below, self, failing]) {
      expect(el.hasAttribute('popover')).toBe(false);
      expect(el.hasAttribute('data-lk-lightbox-layer')).toBe(false);
      expect(el.hasAttribute('data-lk-lightbox-scrim')).toBe(false);
    }
  });

  it('leaves a shared layer an outer lightbox lifted as it was when an inner one closes', () => {
    const buffer = attached();
    const outer = attached();
    const overlay = attached();
    const inner = attached();
    const undoOuter = liftStack([buffer, outer, overlay], outer);
    const undoInner = liftStack([buffer, inner, overlay], inner);
    expect(topLayer).toEqual([buffer, outer, inner, overlay]);
    expect(inner.hasAttribute('data-lk-lightbox-scrim')).toBe(true);

    undoInner();
    expect(topLayer).toEqual([buffer, outer, overlay]);
    expect(buffer.hasAttribute('data-lk-lightbox-scrim')).toBe(true);
    expect(buffer.hasAttribute('data-lk-lightbox-layer')).toBe(true);
    expect(overlay.getAttribute('popover')).toBe('manual');
    expect(inner.hasAttribute('popover')).toBe(false);

    undoOuter();
    expect(topLayer).toEqual([]);
    expect(buffer.hasAttribute('popover')).toBe(false);
  });

  it('keeps a layer shared with an outer lightbox lifted when the outer one closes first', () => {
    const buffer = attached();
    const outer = attached();
    const inner = attached();
    const undoOuter = liftStack([buffer, outer], outer);
    const undoInner = liftStack([buffer, inner], inner);
    undoOuter();
    expect(topLayer).toEqual([buffer, inner]);
    expect(buffer.getAttribute('popover')).toBe('manual');
    expect(buffer.hasAttribute('data-lk-lightbox-layer')).toBe(true);
    undoInner();
    expect(topLayer).toEqual([]);
    expect(buffer.hasAttribute('popover')).toBe(false);
    expect(buffer.hasAttribute('data-lk-lightbox-layer')).toBe(false);
  });

  it('gives a layer back its own popover value once closed', () => {
    const layer = attached();
    layer.setAttribute('popover', 'auto');
    const self = attached();
    const undo = liftStack([layer, self], self);
    expect(layer.getAttribute('popover')).toBe('manual');
    undo();
    expect(topLayer).toEqual([]);
    expect(layer.getAttribute('popover')).toBe('auto');
    expect(self.hasAttribute('popover')).toBe(false);
  });
});

describe('opensLightbox', () => {
  const dblclick = (target: EventTarget | null) => ({ target, defaultPrevented: false });

  it('reads a control in another document as a control', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument as Document;
    const root = doc.body.appendChild(doc.createElement('div'));
    const input = root.appendChild(doc.createElement('input'));
    const plain = root.appendChild(doc.createElement('span'));
    expect(opensLightbox(dblclick(input), root)).toBe(false);
    expect(opensLightbox(dblclick(plain), root)).toBe(true);
  });

  it('refuses a double-click that reached it from outside its own DOM, control or not', () => {
    const root = attached();
    const portal = attached();
    const button = portal.appendChild(document.createElement('button'));
    const text = portal.appendChild(document.createElement('span'));
    expect(opensLightbox(dblclick(button), root)).toBe(false);
    expect(opensLightbox(dblclick(text), root)).toBe(false);
  });

  it('opens from content inside a control that wraps it', () => {
    const label = attached().appendChild(document.createElement('label'));
    const root = label.appendChild(document.createElement('div'));
    const content = root.appendChild(document.createElement('span'));
    expect(opensLightbox(dblclick(content), root)).toBe(true);
    expect(opensLightbox(dblclick(content.appendChild(document.createTextNode('x'))), root)).toBe(
      true,
    );
  });
});

describe('inertOutside', () => {
  const inert = (el: Element) => el.hasAttribute('inert');

  it('keeps the page inert behind a lightbox still open when the one under it closes first', () => {
    const page = attached();
    const lower = attached();
    const upper = lower.appendChild(document.createElement('div'));
    const beside = lower.appendChild(document.createElement('div'));
    const releaseLower = inertOutside([lower]);
    const releaseUpper = inertOutside([upper]);
    expect([page, beside].map(inert)).toEqual([true, true]);
    releaseLower();
    expect([page, beside].map(inert)).toEqual([true, true]);
    releaseUpper();
    expect([page, beside].map(inert)).toEqual([false, false]);
  });

  it('gives the page back once both have closed, the upper first', () => {
    const page = attached();
    const lower = attached();
    const upper = lower.appendChild(document.createElement('div'));
    const releaseLower = inertOutside([lower]);
    const releaseUpper = inertOutside([upper]);
    releaseUpper();
    expect(inert(page)).toBe(true);
    releaseLower();
    expect(inert(page)).toBe(false);
  });

  it('leaves inert what was inert before it', () => {
    const page = attached();
    page.setAttribute('inert', '');
    inertOutside([attached()])();
    expect(inert(page)).toBe(true);
  });
});
