import { describe, expect, it } from 'vitest';
import { claimAttribute } from './claimAttribute';

const NAME = 'data-mode';

function element(before?: string): { el: Element; read: () => string | null } {
  const el = document.createElement('div');
  if (before !== undefined) el.setAttribute(NAME, before);
  return { el, read: () => el.getAttribute(NAME) };
}

describe('claimAttribute', () => {
  it('shows the newest claim, then the one beneath, then what was there before', () => {
    for (const before of [undefined, '', 'own']) {
      const { el, read } = element(before);
      const a = claimAttribute(el, NAME, 'a');
      const b = claimAttribute(el, NAME, 'b');
      expect(read()).toBe('b');
      b.release();
      expect(read()).toBe('a');
      a.release();
      expect(read()).toBe(before ?? null);
    }
  });

  it('shares one claim stack between spellings of an HTML attribute that differ only in case', () => {
    const el = document.createElement('div');
    const upper = claimAttribute(el, 'INERT', '');
    const lower = claimAttribute(el, 'inert', '');
    upper.release();
    expect(el.hasAttribute('inert')).toBe(true);
    lower.release();
    expect(el.hasAttribute('inert')).toBe(false);
  });

  it('keeps case-distinct names apart where the document does not fold them', () => {
    const doc = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg');
    const el = doc.documentElement;
    const a = claimAttribute(el, 'viewBox', '0 0 1 1');
    const b = claimAttribute(el, 'viewbox', 'x');
    b.release();
    expect(el.getAttribute('viewBox')).toBe('0 0 1 1');
    expect(el.getAttribute('viewbox')).toBeNull();
    a.release();
    expect(el.getAttribute('viewBox')).toBeNull();
  });

  it('keeps the newest shown while an older claim changes or leaves', () => {
    const { el, read } = element();
    const a = claimAttribute(el, NAME, 'a');
    const b = claimAttribute(el, NAME, 'b');
    a.set('a2');
    expect(read()).toBe('b');
    a.raise();
    expect(read()).toBe('a2');
    b.release();
    expect(read()).toBe('a2');
    a.release();
    a.release();
    a.set('late');
    a.raise();
    expect(read()).toBeNull();
  });

  it('leaves alone what an app wrote while it was claimed', () => {
    const { el, read } = element('own');
    const a = claimAttribute(el, NAME, 'a');
    const b = claimAttribute(el, NAME, 'b');
    el.setAttribute(NAME, 'app');
    b.release();
    expect(read()).toBe('app');
    a.release();
    expect(read()).toBe('app');
  });

  it('leaves an attribute an app removed while it was claimed removed', () => {
    const { el, read } = element('own');
    const a = claimAttribute(el, NAME, 'a');
    el.removeAttribute(NAME);
    a.release();
    expect(read()).toBeNull();
  });

  it('gives back an app value that a later claim was written over', () => {
    const { el, read } = element('own');
    const a = claimAttribute(el, NAME, 'a');
    el.setAttribute(NAME, 'app');
    a.set('a2');
    expect(read()).toBe('a2');
    a.release();
    expect(read()).toBe('app');
  });

  it('starts afresh once every claim is gone', () => {
    const { el, read } = element('own');
    claimAttribute(el, NAME, 'a').release();
    el.setAttribute(NAME, 'next');
    claimAttribute(el, NAME, 'a').release();
    expect(read()).toBe('next');
  });
});
