import { describe, it, expect } from 'vitest';
import { collectElementsByTag } from './elements';

const docOf = (body: string): Element =>
  new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`, 'image/svg+xml',
  ).documentElement;

describe('collectElementsByTag', () => {
  it.each(['lineargradient', 'pattern', 'clippath', 'marker'])(
    'leaves out a %s whose id an earlier element of another tag holds',
    (tag) => {
      const root = docOf(`<rect id="paint"/><defs><${tag} id="paint"/><${tag} id="own"/></defs>`);
      const table = collectElementsByTag(root, new Set([tag]));
      expect(table.has('paint')).toBe(false);
      expect(table.get('own')?.getAttribute('id')).toBe('own');
    },
  );

  it('keeps the first of two elements of the same tag', () => {
    const root = docOf('<linearGradient id="g" x1="1"/><linearGradient id="g" x1="2"/>');
    expect(collectElementsByTag(root, new Set(['lineargradient'])).get('g')?.getAttribute('x1')).toBe('1');
  });
});
