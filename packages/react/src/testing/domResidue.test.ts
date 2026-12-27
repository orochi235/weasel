import { afterEach, describe, expect, it } from 'vitest';
import { domResidue } from './domResidue';

afterEach(() => {
  document.body.innerHTML = '';
  document.body.removeAttribute('class');
});

describe('domResidue', () => {
  it('tells apart a portal host that kept an overlay a mount appended', () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'portal-host';
    host.appendChild(document.createElement('div'));
    const before = domResidue();
    host.appendChild(document.createElement('div'));
    expect(domResidue()).not.toEqual(before);
  });

  it('tells apart an attribute left on a persistent wrapper', () => {
    const wrapper = document.body.appendChild(document.createElement('div'));
    wrapper.id = 'app';
    const before = domResidue();
    wrapper.style.overflow = 'hidden';
    expect(domResidue()).not.toEqual(before);
    wrapper.removeAttribute('style');
    wrapper.classList.add('scroll-locked');
    expect(domResidue()).not.toEqual(before);
  });

  it('tells apart text left in a portal host or directly under body', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const before = domResidue();
    host.append('Saved');
    expect(domResidue()).not.toEqual(before);
    host.replaceChildren();
    document.body.append('stray');
    expect(domResidue()).not.toEqual(before);
  });

  it('tells apart aria-hidden moved to an equivalent sibling', () => {
    const [a, b] = [document.createElement('section'), document.createElement('section')];
    document.body.append(a, b);
    a.setAttribute('aria-hidden', 'true');
    const before = domResidue();
    a.removeAttribute('aria-hidden');
    b.setAttribute('aria-hidden', 'true');
    expect(domResidue()).not.toEqual(before);
  });

  it('tells apart a text moved past an element sibling', () => {
    document.body.innerHTML = '<p>hi <b>there</b></p>';
    const p = document.body.firstElementChild!;
    const before = domResidue();
    p.append(p.firstChild!);
    expect(domResidue()).not.toEqual(before);
  });

  it('tells apart an overlay or a style left in an open shadow root, nested ones included', () => {
    const outer = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const inner = outer.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    for (const [root, tag] of [[outer, 'div'], [inner, 'style']] as const) {
      const before = domResidue();
      root.append(document.createElement(tag));
      expect(domResidue()).not.toEqual(before);
    }
  });

  it('compares equal for the same tree', () => {
    document.body.innerHTML = '<main id="m" class="x"><p>hi <b>there</b></p></main>';
    expect(domResidue()).toEqual(domResidue());
  });
});
