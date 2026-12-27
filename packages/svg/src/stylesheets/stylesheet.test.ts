import { describe, expect, it } from 'vitest';
import { keyframesOf, ownProp } from '../cascade/cascade';
import { parseDeclarations, selectorText } from './cssScan';
import { specificity, specificityFor } from './specificity';
import { parseStylesheet } from './stylesheet';

/** The fill the cascade gives `<rect id="r">` under `css`, its other attributes `attrs`. */
const fill = (css: string, attrs = ''): string | null => {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style><rect id="r" ${attrs}/></svg>`, 'image/svg+xml',
  );
  return ownProp(doc.getElementById('r')!, 'fill');
};

const keyframeNames = (css: string): string[] => {
  const names: string[] = [];
  parseStylesheet(css, 0, { onKeyframes: (name) => names.push(name) });
  return names;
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

describe('stylesheet tokens', () => {
  it('reads a comment in a selector as no whitespace', () => {
    expect(fill('rect/**/.accent { fill: #f00 }', 'class="accent"')).toBe('#f00');
    expect(fill('svg/**/ /**/rect { fill: #f00 }')).toBe('#f00');
  });

  it('keeps two names a comment parts from reading as one', () => {
    expect(selectorText('re/**/ct')).toBe('re/**/ct');
    expect(selectorText('.a\\31/**/ b')).toBe('.a\\31/**/ b');
    expect(fill('re/**/ct { fill: #f00 }')).toBeNull();
  });

  it('reads an at-rule whose name is escaped', () => {
    expect(fill('@m\\65 dia all { rect { fill: #f00 } }')).toBe('#f00');
  });

  it('reads an escaped property name', () => {
    expect(fill('rect { f\\69 ll: #f00 }')).toBe('#f00');
  });

  it('reads a last at-rule that no semicolon ends', () => {
    const warnings: string[] = [];
    parseStylesheet('@import "theme.css"', 0, { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['@import "theme.css" is not fetched; its rules do not apply']);
    expect(fill('@layer a { @layer x, y } @layer a.y { rect { fill: #f00 } } @layer a.x { rect { fill: #00f } }')).toBe('#f00');
  });

  it('reads !important by its tokens, escaped or not', () => {
    expect(fill('rect { fill: #f00 !\\69 mportant; fill: #00f }')).toBe('#f00');
    expect(parseDeclarations('font-family: Rock\\!important')).toEqual([{ prop: 'font-family', value: 'Rock\\!important', important: false }]);
  });

  it('drops only the declaration whose string a newline cuts off', () => {
    expect(fill('rect { font-family: "broken\n; fill: #f00 } circle { fill: #00f }')).toBe('#f00');
    expect(keyframeNames('@keyframes "a\n { from { x: 1px } }')).toEqual([]);
    expect(parseDeclarations('font-family: "a;b\n; fill: red')).toEqual([{ prop: 'fill', value: 'red', important: false }]);
  });

  it('ends a prelude only outside url() and brackets', () => {
    const warnings: string[] = [];
    parseStylesheet(
      '@import url(data:text/css;charset=utf-8,rect%7B{fill:red%7D); @import "theme.css";', 0, { onWarn: (m) => warnings.push(m) },
    );
    expect(warnings).toEqual([
      expect.stringContaining('url(data:text/css;charset=utf-8,rect%7B{fill:red%7D) is'), expect.stringContaining('"theme.css"'),
    ]);
    expect(fill('@media (a;b{c}) { rect { fill: #0f0 } } rect { fill: #f00 }')).toBe('#f00');
  });

  it('names keyframes by what an escaped or quoted name spells', () => {
    const names: string[] = [];
    parseStylesheet('@keyframes f\\61 de {} @keyframes "f\\61 de" {} @-webkit-keyframes/**/x {}', 0, { onKeyframes: (n) => names.push(n) });
    expect(names).toEqual(['fade', 'fade', 'x']);
  });

  it('refuses a reserved word as a bare keyframes name, and takes it quoted', () => {
    expect(keyframeNames('@keyframes "none" {} @keyframes none {} @keyframes n\\6fne {} @keyframes Initial {} @keyframes "initial" {}'))
      .toEqual(['none', 'initial']);
  });
});

describe('layer names', () => {
  it('opens a layer whose name starts with a double hyphen', () => {
    expect(fill('@layer --theme { rect { fill: #f00 } }')).toBe('#f00');
  });

  it('drops a layer rule named by a CSS-wide keyword in any segment, escaped or not', () => {
    for (const name of ['initial', 'INHERIT', 'a.unset', 'r\\65 vert']) {
      expect([name, fill(`@layer base { rect { fill: #f00 } } @layer ${name} { rect { fill: #00f } }`)]).toEqual([name, '#f00']);
    }
    expect(fill('@layer b, initial; @layer a { rect { fill: #00f } } @layer b { rect { fill: #f00 } }')).toBe('#f00');
  });

  it('opens an anonymous layer where its prelude is only a comment', () => {
    expect(fill('@layer /* vendor */ { rect { fill: #f00 } }')).toBe('#f00');
    expect(fill('@layer a /* 1 */ , b /* 2 */ ; @layer b { rect { fill: #f00 } } @layer a { rect { fill: #00f } }')).toBe('#f00');
    expect(fill('rect { fill: #f00 } @layer /* vendor */ { rect { fill: #00f } }')).toBe('#f00');
  });

  it('opens one layer for a name and its escaped spelling', () => {
    expect(fill('@layer th\\65 me { rect { fill: #f00 } }')).toBe('#f00');
    expect(fill('@layer th\\65 me; @layer other { rect { fill: #0f0 } } @layer theme { rect { fill: #f00 } }')).toBe('#0f0');
  });
});

describe('a layer name holding an escaped dot', () => {
  it('is a layer apart from the nested one its text spells', () => {
    const rules = '@layer ui\\.buttons { rect { fill: #f00 } } @layer mid { rect { fill: #0f0 } } @layer ui.buttons { rect { fill: #00f } }';
    expect(fill(`@layer ui\\.buttons, mid, ui.buttons; ${rules}`)).toBe('#00f');
    expect(fill(`@layer ui.buttons, mid, ui\\.buttons; ${rules}`)).toBe('#f00');
    expect(fill('@layer ui\\.buttons, mid, ui.buttons; @layer ui\\.buttons { rect { fill: #f00 } } @layer mid { rect { fill: #0f0 } }')).toBe('#0f0');
  });
});

describe('keyframes in layers', () => {
  const body = (...sheets: string[]): string | undefined => keyframesOf(new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${sheets.map((css) => `<style>${css}</style>`).join('')}</svg>`, 'image/svg+xml',
  ), 'k')?.trim();

  it('takes the definition in the highest layer, then the last', () => {
    expect(body('@keyframes k { plain } @layer a { @keyframes k { a } }')).toBe('plain');
    expect(body('@layer a, b; @layer b { @keyframes k { b } } @layer a { @keyframes k { a } }')).toBe('b');
    expect(body('@layer a, b;', '@layer b { @keyframes k { b } }', '@layer a { @keyframes k { a } }')).toBe('b');
    expect(body('@layer a { @keyframes k { first } @keyframes k { last } }')).toBe('last');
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

  it('drops a pseudo-element from a forgiving list, where it is never valid', () => {
    const css = (list: string) => `rect.item.hot { fill: #00f } ${list} { fill: #f00 }`;
    for (const list of [':is(.item, #unused::before)', ':is(.item, #unused:before)', ':is(.item, :is(rect, #unused::before))']) {
      expect(fill(css(list), 'class="item hot"')).toBe('#00f');
    }
    expect(specificity('rect::before')).toEqual([0, 0, 2]);
  });
});
