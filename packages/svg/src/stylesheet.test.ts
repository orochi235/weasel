import { describe, expect, it } from 'vitest';
import { ownProp } from './cascade';
import { specificityFor } from './specificity';

/** The fill the cascade gives `<rect id="r">` under `css`, its other attributes `attrs`. */
const fill = (css: string, attrs = ''): string | null => {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style><rect id="r" ${attrs}/></svg>`, 'image/svg+xml',
  );
  return ownProp(doc.getElementById('r')!, 'fill');
};

describe('stylesheet scanning', () => {
  it('reads an escaped semicolon or comma as part of its selector', () => {
    expect(fill('.a\\;b { fill: #f00 }', 'class="a;b"')).toBe('#f00');
    expect(fill('.icon\\,large { fill: #f00 }', 'class="icon,large"')).toBe('#f00');
  });

  it('leaves comment and CDATA markers inside a string alone', () => {
    expect(fill('[data-k="a&lt;!--b"] { fill: #f00 }', 'data-k="a&lt;!--b"')).toBe('#f00');
    expect(fill('[data-k="a]]&gt;b"] { fill: #f00 }', 'data-k="a]]&gt;b"')).toBe('#f00');
    expect(fill('&lt;!-- rect { fill: #0f0 } --&gt;')).toBe('#0f0');
  });
});

describe('layer names', () => {
  it('opens a layer whose name starts with a double hyphen', () => {
    expect(fill('@layer --theme { rect { fill: #f00 } }')).toBe('#f00');
  });

  it('opens one layer for a name and its escaped spelling', () => {
    expect(fill('@layer th\\65 me { rect { fill: #f00 } }')).toBe('#f00');
    expect(fill('@layer th\\65 me; @layer other { rect { fill: #0f0 } } @layer theme { rect { fill: #f00 } }')).toBe('#0f0');
  });
});

describe('selector validity', () => {
  it('drops a whole rule whose selector list has an invalid selector', () => {
    expect(fill('rect, :unknown-pseudo { fill: #f00 }')).toBeNull();
    expect(fill('rect, #r { fill: #f00 }')).toBe('#f00');
  });

  it('weighs a forgiving list by the branches it keeps', () => {
    expect(specificityFor(':is(rect, #unused:no-such-pseudo)', (s) => !s.includes('no-such'))).toEqual([0, 0, 1]);
    expect(specificityFor(':not(rect, #a)', (s) => !s.includes('#'))).toEqual([1, 0, 0]);
    expect(fill('rect.active { fill: #00f } :is(rect, #unused:no-such-pseudo) { fill: #f00 }', 'class="active"')).toBe('#00f');
  });
});
