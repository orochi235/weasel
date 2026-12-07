import { afterEach, describe, expect, it } from 'vitest';
import { domResidue } from './domResidue';

afterEach(() => {
  document.body.innerHTML = '';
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
});
