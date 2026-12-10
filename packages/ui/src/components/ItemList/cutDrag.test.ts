import { afterEach, expect, it } from 'vitest';
import { CUT_SLOT_ATTR, slotAt } from './cutDrag';

afterEach(() => { document.body.replaceChildren(); });

// jsdom has no hit testing: these stub elementFromPoint, so they check which root is asked, not real geometry.
it('finds a cut bar inside a shadow root, which its document sees only as the host', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const list = shadow.appendChild(document.createElement('div'));
  const bar = list.appendChild(document.createElement('div'));
  bar.setAttribute(CUT_SLOT_ATTR, '2');
  Object.assign(document, { elementFromPoint: () => host });
  Object.assign(shadow, { elementFromPoint: () => bar });
  try {
    expect(slotAt(list, { x: 5, y: 5 })).toBe(2);
  } finally {
    delete (document as Partial<Document>).elementFromPoint;
  }
});

it('leaves a bar of a list nested inside the surface to that list', () => {
  const outer = document.body.appendChild(document.createElement('div'));
  const head = outer.appendChild(document.createElement('div'));
  const inner = head.appendChild(document.createElement('div'));
  const bar = inner.appendChild(document.createElement('div'));
  bar.setAttribute(CUT_SLOT_ATTR, '0');
  Object.assign(document, { elementFromPoint: () => bar });
  try {
    expect(slotAt(outer, { x: 5, y: 5 })).toBeNull();
    expect(slotAt(inner, { x: 5, y: 5 })).toBe(0);
  } finally {
    delete (document as Partial<Document>).elementFromPoint;
  }
});
