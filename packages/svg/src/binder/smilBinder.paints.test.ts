import { describe, expect, it } from 'vitest';
import { dashPattern, tryParseColor } from '@weasel-js/paint';
import { parseSvg, type SvgPathNode } from '../index';
import { play, type Shown } from './played.fixture';

describe('svgClipBinder on paints', () => {
  it('paints a shape whose fill or stroke is none', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="none"><set attributeName="fill" to="red" dur="1s"/>'
      + '<set attributeName="stroke" to="blue" dur="1s"/></rect>');
    const shown = dataAt('r', 500);
    expect(shown.fill?.paint?.color).toBe('#ff0000');
    expect(shown.stroke).toMatchObject({ paint: { color: '#0000ff' }, width: 1 });
  });

  it('gives a stroke `none` left the width, dashes and caps the shape writes, as it paints it', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" stroke="none" stroke-width="4" stroke-dasharray="2 1" stroke-linecap="round">'
      + '<set attributeName="stroke" to="blue" dur="1s"/></rect>'
      + '<g transform="scale(2)"><rect id="s" width="5" height="5" stroke-width="3"><set attributeName="stroke" to="red" dur="1s"/></rect></g>');
    expect(dataAt('r', 500).stroke).toMatchObject({ paint: { color: '#0000ff' }, width: 4, dash: [2, 1], cap: 'round' });
    expect(dataAt('s', 500).stroke).toMatchObject({ paint: { color: '#ff0000' }, width: 6 });
  });

  it('gives a stroke whose reference names nothing the width, dashes, and caps the shape writes', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" stroke="url(#missing)" stroke-width="4" stroke-dasharray="2 1" stroke-linecap="round">'
      + '<set attributeName="stroke" to="blue" dur="1s"/></rect>');
    expect(dataAt('r', 500).stroke).toMatchObject({ paint: { color: '#0000ff' }, width: 4, dash: [2, 1], cap: 'round' });
  });

  it('paints each color at its own alpha, under the shape\'s fill opacity alone', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="rgba(255,0,0,0.5)"><animate attributeName="fill" from="rgba(255,0,0,0.5)" to="blue" dur="1s" fill="freeze"/></rect>'
      + '<rect id="s" width="5" height="5" fill="rgba(255,0,0,0.5)" fill-opacity="0.5"><animate attributeName="fill" from="rgba(255,0,0,0.5)" to="blue" dur="1s" fill="freeze"/></rect>');
    const alphaOf = (shown: Shown) => tryParseColor(shown.fill!.paint!.color!)![3] * (shown.fill!.paint!.opacity ?? 1);
    expect(alphaOf(dataAt('r', 0))).toBeCloseTo(0.5, 2);
    expect(alphaOf(dataAt('r', 1500))).toBeCloseTo(1, 5);
    expect(alphaOf(dataAt('s', 0))).toBeCloseTo(0.25, 2);
    expect(alphaOf(dataAt('s', 1500))).toBeCloseTo(0.5, 5);
  });

  it('keeps a non-scaling stroke width in px as it animates it', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 10" stroke="black" stroke-width="2" vector-effect="non-scaling-stroke">'
      + '<animate attributeName="stroke-width" from="2" to="4" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.width).toEqual({ px: 3 });
  });

  it('leaves a non-scaling stroke\'s animated dashes and offset in its own units, as its static import does', () => {
    const { dataAt } = play('<g transform="scale(3)"><path id="p" d="M0 0L10 0" stroke="black" stroke-dasharray="2 2" vector-effect="non-scaling-stroke">'
      + '<animate attributeName="stroke-dasharray" from="2 2" to="4 4" dur="1s"/><animate attributeName="stroke-dashoffset" from="0" to="2" dur="1s"/></path></g>');
    expect(dataAt('p', 0).stroke?.dash).toEqual([2, 2]);
    expect(dataAt('p', 500).stroke).toMatchObject({ dash: [3, 3], dashOffset: 1 });
  });

  it('scales a group\'s stroke width on an unanimated child by the transform its parse baked into it', () => {
    const { dataAt } = play('<g id="g" transform="scale(2)" stroke="black" stroke-width="1"><animate attributeName="stroke-width" from="1" to="3" dur="1s"/>'
      + '<rect id="r" width="5" height="5"/></g>');
    expect(dataAt('r', 0).stroke?.width).toBeCloseTo(2, 5);
    expect(dataAt('r', 500).stroke?.width).toBeCloseTo(4, 5);
  });

  it('moves a group\'s stroke lengths on each child taking them, a translucent one included', () => {
    const { dataAt } = play('<g id="g" stroke="black" stroke-width="2" stroke-dasharray="2 2">'
      + '<animate attributeName="stroke-width" from="2" to="10" dur="1s"/><animate attributeName="stroke-dasharray" from="2 2" to="4 4" dur="1s"/>'
      + '<path id="a" d="M0 0L10 0" opacity="0.5"/><path id="b" d="M0 5L20 5"/></g>');
    for (const id of ['a', 'b']) expect(dataAt(id, 500).stroke).toMatchObject({ width: 6, dash: [3, 3] });
  });

  it('ends an inherited fill opacity\'s animation at the opacity it names', () => {
    const { dataAt } = play('<g fill-opacity="0.5"><rect id="r" width="5" height="5" fill="red">'
      + '<animate attributeName="fill-opacity" from="0.5" to="1" dur="1s" fill="freeze"/></rect></g>');
    expect(dataAt('r', 0).fill?.paint?.opacity ?? 1).toBeCloseTo(0.5, 5);
    expect(dataAt('r', 1500).fill?.paint?.opacity ?? 1).toBeCloseTo(1, 5);
  });

  it('keeps a translucent color\'s own alpha as its fill opacity rises from 0', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="rgba(255,0,0,.25)" fill-opacity="0">'
      + '<animate attributeName="fill-opacity" from="0" to="1" dur="1s" fill="freeze"/></rect>');
    expect(dataAt('r', 500).fill?.paint?.opacity ?? 1).toBeCloseTo(0.125, 5);
    expect(dataAt('r', 1500).fill?.paint?.opacity ?? 1).toBeCloseTo(0.25, 5);
  });

  it('interpolates a dash pattern to one of another length, its own repeated out to match', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 0" stroke="black" stroke-dasharray="2 4"><animate attributeName="stroke-dasharray" to="1 2 3 4" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.dash).toEqual([1.5, 3, 2.5, 4]);
    expect(dataAt('p', 1500).stroke?.dash).toEqual([2, 4, 2, 4]);
  });

  it('draws a solid stroke solid again once its dash animation lets go', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 0" stroke="black"><animate attributeName="stroke-dasharray" from="4 4" to="8 8" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.dash).toEqual([6, 6]);
    expect(dashPattern(dataAt('p', 1500).stroke?.dash)).toBe('solid');
  });
});

describe('svgClipBinder on paints a <use> copy inherits', () => {
  const LATER = '<rect width="1" height="1" fill="#00ff00"><animate attributeName="x" from="0" to="1" dur="3s"/></rect>';

  it('moves every leaf of a used group with the paint its <use> inherits', () => {
    const { fillsAt } = play('<defs><g id="pair"><rect width="5" height="5"/><rect x="6" width="5" height="5"/></g></defs>'
      + '<g fill="red"><animate attributeName="fill" from="red" to="blue" dur="1s" fill="freeze"/><use href="#pair"/></g>' + LATER);
    expect(fillsAt(1500).slice(0, 2)).toEqual(['#0000ff', '#0000ff']);
  });

  it('leaves a used shape\'s own paint alone as the paint around its <use> moves', () => {
    const { fillsAt } = play('<defs><rect id="own" width="5" height="5" fill="red"/></defs>'
      + '<g fill="green"><animate attributeName="fill" from="green" to="blue" dur="1s" fill="freeze"/><use href="#own"/></g>' + LATER);
    expect(fillsAt(1500)[0]).toBe('#ff0000');
  });
});

describe('svgClipBinder on the dashes of a shape that states its pathLength', () => {
  const CSS = '@keyframes k { from { stroke-dasharray: 1 2; stroke-dashoffset: 0 } to { stroke-dasharray: 2 4; stroke-dashoffset: 2 } } .k { animation: k 1s linear both }';
  const SMIL = '<animate attributeName="stroke-dasharray" values="1 2;2 4" dur="1s"/><animate attributeName="stroke-dashoffset" values="0;2" dur="1s"/>';

  it('measures animated dashes and offsets by it, in CSS and SMIL, through a scale and with a non-scaling stroke', () => {
    const shape = (attrs: string, body = '') => `<path id="p" d="M0 0H100" pathLength="10" stroke="black" stroke-dasharray="1 2" ${attrs}>${body}</path>`;
    for (const body of [`<style>${CSS}</style>${shape('class="k"')}`, shape('', SMIL)]) {
      const { dataAt } = play(body);
      expect(dataAt('p', 0).stroke?.dash).toEqual([10, 20]);
      expect(dataAt('p', 500).stroke).toMatchObject({ dash: [15, 30], dashOffset: 10 });
    }
    expect(play(`<g transform="scale(2)">${shape('', SMIL)}</g>`).dataAt('p', 500).stroke).toMatchObject({ dash: [30, 60], dashOffset: 20 });
    expect(play(`<g transform="scale(2)">${shape('vector-effect="non-scaling-stroke"', SMIL)}</g>`).dataAt('p', 500).stroke).toMatchObject({ dash: [15, 30], dashOffset: 10 });
  });

  it('measures a dash its group animates by each shape\'s own, one of 0 staying solid', () => {
    const { dataAt } = play(`<g id="g" stroke="black" stroke-dasharray="1 2">${SMIL}<path id="none" d="M0 0H100" pathLength="0"/>`
      + '<path id="ten" d="M0 0H100" pathLength="10"/><path id="fifty" d="M0 0H100" pathLength="50"/><path id="plain" d="M0 0H100"/></g>');
    expect(['ten', 'fifty', 'plain'].map((id) => dataAt(id, 500).stroke?.dash)).toEqual([[15, 30], [3, 6], [1.5, 3]]);
    expect(dataAt('none', 500).stroke?.dash).toBeUndefined();
  });

  it('keeps an endless gap at a zero pathLength as its dash animation changes', () => {
    const { dataAt } = play('<path id="gapped" d="M0 0H100" pathLength="0" stroke="black" stroke-dasharray="0 4">'
      + '<animate attributeName="stroke-dasharray" values="0 4;2 4" keyTimes="0;0.5" calcMode="discrete" dur="1s"/></path>');
    expect(dashPattern(dataAt('gapped', 250).stroke?.dash)).toBe('non-finite');
    expect(dataAt('gapped', 750).stroke?.dash).toBeUndefined();
  });

  it.each(['round', 'square'])('keeps a %s cap at the start of a zero-length dash', (cap) => {
    const { nodes } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H100" pathLength="0" stroke="black" stroke-linecap="${cap}" stroke-dasharray="0 4"/></svg>`);
    const stroke = (nodes[0] as SvgPathNode).stroke;
    expect(stroke?.cap).toBe(cap);
    expect(stroke?.dash?.[0]).toBe(0);
    expect(stroke?.dash?.[1]).toBeGreaterThan(100);
  });

  it('gives a stroke `none` left its measured dashes as it paints it', () => {
    const { dataAt } = play('<path id="p" d="M0 0H100" pathLength="10" stroke="none" stroke-dasharray="1 2"><set attributeName="stroke" to="blue" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke).toMatchObject({ paint: { color: '#0000ff' }, dash: [10, 20] });
  });

  it('warns only where the shape\'s own length animates', () => {
    const warnings = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><line id="l" x2="100" pathLength="10" stroke="black" stroke-dasharray="1 2">${body}</line></svg>`).warnings;
    expect(warnings(SMIL)).toEqual([]);
    expect(warnings('<animate attributeName="x2" from="100" to="50" dur="1s"/>')).toEqual([expect.stringContaining('pathLength')]);
  });
});

describe('svgClipBinder on a paint an element both animates and inherits', () => {
  it('follows the animation it inherits until its own begins, and again once its own lets go', () => {
    const { dataAt } = play('<g id="g" fill="#ff0000"><animate attributeName="fill" values="#ff0000;#0000ff" dur="2s" fill="freeze"/>'
      + '<rect id="q" width="5" height="5"/>'
      + '<rect id="r" width="5" height="5"><animate attributeName="fill" values="#00ff00;#00ff00" begin="1s" dur="1s"/></rect></g>');
    const colorOf = (id: string, ms: number) => dataAt(id, ms).fill?.paint?.color;
    expect(colorOf('q', 500)).not.toBe('#ff0000');
    expect(colorOf('r', 500)).toBe(colorOf('q', 500));
    expect(colorOf('r', 1500)).toBe('#00ff00');
    expect(colorOf('r', 2500)).toBe('#0000ff');
  });
});
