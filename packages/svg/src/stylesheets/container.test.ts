import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { ParseOptions, SvgPathNode } from '../types';

const RED = { kind: 'solid', color: '#ff0000' };
const BLACK = { kind: 'solid', color: '#000000' };

/** The fill of a rect in a 400 x 200 document whose root is styled by `root` and whose sheet is `css`. */
function fillOf(css: string, root = 'container-type: size', opts?: ParseOptions): unknown {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" style="${root}">`
    + `<style>${css}</style><g><rect width="1" height="1"/></g></svg>`;
  const group = parseSvg(svg, opts).nodes[0] as { children: SvgPathNode[] };
  return group.children[0].fill;
}

describe('@container against the root <svg>', () => {
  it('applies a rule whose size query the root holds', () => {
    expect(fillOf('@container (min-width: 300px) { rect { fill: red } }')).toEqual(RED);
    expect(fillOf('@container (width > 500px) { rect { fill: red } }')).toEqual(BLACK);
    expect(fillOf('@container (height = 200px) and (orientation: landscape) { rect { fill: red } }')).toEqual(RED);
    expect(fillOf('@container not (width &lt; 300px) { rect { fill: red } }')).toEqual(RED);
    expect(fillOf('@container (aspect-ratio: 2 / 1) { rect { fill: red } }')).toEqual(RED);
  });

  it('applies nothing when the root is not a size container', () => {
    expect(fillOf('@container (min-width: 1px) { rect { fill: red } }', '')).toEqual(BLACK);
    expect(fillOf('@container (min-width: 1px) { rect { fill: red } }', 'container-type: normal')).toEqual(BLACK);
  });

  it('reads the container type from a stylesheet rule and from the shorthand', () => {
    expect(fillOf('svg { container-type: size } @container (min-width: 1px) { rect { fill: red } }', '')).toEqual(RED);
    expect(fillOf('@container (min-width: 1px) { rect { fill: red } }', 'container: card / size')).toEqual(RED);
    expect(fillOf('@container card (min-width: 1px) { rect { fill: red } }', 'container-type: size; container: card')).toEqual(BLACK);
    expect(fillOf('@container card (min-width: 1px) { rect { fill: red } }', 'container: card; container-type: size')).toEqual(RED);
  });

  it('drops a container declaration CSS rejects', () => {
    const css = '@container outer (min-width: 1px) { rect { fill: red } }';
    for (const bad of ['outer / size / garbage', 'outer /', '/ size', 'outer / huge', 'inherit / size', 'and / size']) {
      expect([bad, fillOf(css, `container: ${bad}`)]).toEqual([bad, BLACK]);
      expect([bad, fillOf(css, `container: outer / size; container: ${bad}`)]).toEqual([bad, RED]);
    }
    expect(fillOf(css, 'container: inner outer / size')).toEqual(RED);
  });

  it('answers only the inline axis for an inline-size container', () => {
    const root = 'container-type: inline-size';
    expect(fillOf('@container (inline-size >= 400px) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container (min-height: 1px) { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container (block-size > 1px) { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container (block-size > 1px) { rect { fill: red } }')).toEqual(RED);
  });

  it('answers size queries for a container that is one of scroll state too', () => {
    const css = '@container (inline-size > 1px) { rect { fill: red } }';
    for (const type of ['inline-size scroll-state', 'scroll-state size', 's\\69 ze SCROLL-STATE']) {
      expect([type, fillOf(css, `container-type: ${type}`)]).toEqual([type, RED]);
    }
    expect(fillOf(css, 'container-type: scroll-state')).toEqual(BLACK);
    expect(fillOf(css, 'container-type: size; container-type: size inline-size')).toEqual(RED);
    expect(fillOf('@container (height > 1px) { rect { fill: red } }', 'container-type: scroll-state inline-size')).toEqual(BLACK);
  });

  it('matches a named query against the names the root declares', () => {
    const root = 'container-type: size; container-name: card page';
    expect(fillOf('@container page (min-width: 1px) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container sidebar (min-width: 1px) { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container sidebar (min-width: 1px) { rect { fill: red } }')).toEqual(BLACK);
    expect(fillOf('@container p\\61ge (min-width: 1px) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container page (min-width: 1px) { rect { fill: red } }', 'container: p\\61ge / size')).toEqual(RED);
  });

  it('reads a name starting with a double hyphen', () => {
    expect(fillOf('@container --card (min-width: 1px) { rect { fill: red } }', 'container: --card / size')).toEqual(RED);
  });

  it('drops a name list holding a reserved word, escaped or not', () => {
    for (const word of ['none', '\\6e one', 'Inherit', '\\69 nitial', 'an\\64 ', 'default']) {
      const root = `container-type: size; container-name: main; container-name: sidebar ${word}`;
      expect([word, fillOf('@container main (min-width: 1px) { rect { fill: red } }', root)]).toEqual([word, RED]);
    }
  });

  it('resets the name for an escaped CSS-wide keyword', () => {
    const root = 'container-type: size; container-name: main; container-name: \\69 nitial';
    expect(fillOf('@container main (min-width: 1px) { rect { fill: red } }', root)).toEqual(BLACK);
  });

  it('never applies to the root itself, which has no container above it', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" style="container-type: size">'
      + '<style>@container (min-width: 1px) { svg { fill: red } }</style><rect width="1" height="1"/></svg>';
    expect((parseSvg(svg).nodes[0] as SvgPathNode).fill).toEqual(BLACK);
  });

  it('answers no to what a size container cannot be asked', () => {
    expect(fillOf('@container style(--theme: dark) { rect { fill: red } }')).toEqual(BLACK);
    expect(fillOf('@container (prefers-color-scheme: light) { rect { fill: red } }')).toEqual(BLACK);
    expect(fillOf('@container (hover: none) { rect { fill: red } }')).toEqual(BLACK);
  });

  it('refuses a media type, and a feature that is not of its size, however the query wraps it', () => {
    for (const query of ['not print', 'screen', '(not (scripting: enabled))', '(device-width > 1px)', '(width > 1px) or (hover: none)']) {
      expect([query, fillOf(`@container ${query} { rect { fill: red } }`)]).toEqual([query, BLACK]);
    }
    expect(fillOf('@container (width > 1px) or style(--color: red) { rect { fill: red } }')).toEqual(RED);
  });

  it('takes em, rem, and ex of the root\'s font size', () => {
    const root = 'container-type: size; font-size: 20px';
    expect(fillOf('@container (min-width: 24em) { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container (width = 20em) and (width = 20rem) and (width = 40ex) { rect { fill: red } }', root)).toEqual(RED);
  });

  it('takes a calculated size, an em in it of the root\'s font size', () => {
    const root = 'container-type: size; font-size: 20px';
    expect(fillOf('@container (width = calc(10em + 200px)) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container (width > calc(10em + 200px)) { rect { fill: red } }', root)).toEqual(BLACK);
  });

  it('nests with the other conditional rules and keeps the cascade order', () => {
    expect(fillOf('@media screen { @container (min-width: 1px) { rect { fill: red } } }')).toEqual(RED);
    expect(fillOf('@container (min-width: 1px) { @media print { rect { fill: red } } }')).toEqual(BLACK);
    expect(fillOf('@container (min-width: 1px) { @container (max-width: 1px) { rect { fill: red } } }')).toEqual(BLACK);
    expect(fillOf('@container (min-width: 1px) { rect { fill: blue } } rect { fill: red }')).toEqual(RED);
    expect(fillOf('rect { fill: blue } @container (min-width: 1px) { rect { fill: red } }')).toEqual(RED);
  });

  it('sizes the root from the media environment a caller overrides', () => {
    expect(fillOf('@container (min-width: 1000px) { rect { fill: red } }', 'container-type: size', { media: { width: 1200 } }))
      .toEqual(RED);
  });

  it('holds a comma-separated query list when any of its queries does', () => {
    const root = 'container: side / size';
    expect(fillOf('@container card (width > 10px), side (width > 10px) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container side (width > 10px), card (width > 10px) { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container (width > 900px), (height = 200px) { rect { fill: red } }')).toEqual(RED);
    expect(fillOf('@container card (width > 10px), side (width > 900px) { rect { fill: red } }', root)).toEqual(BLACK);
  });

  it('holds for a name alone, and not for an empty query', () => {
    const root = 'container: side / size';
    expect(fillOf('@container side { rect { fill: red } }', root)).toEqual(RED);
    expect(fillOf('@container card { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container { rect { fill: red } }', root)).toEqual(BLACK);
    expect(fillOf('@container (width > 900px), { rect { fill: red } }', root)).toEqual(BLACK);
  });
});
