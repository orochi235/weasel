import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../read/parse';

const firstValue = (css: string, body: string, target: string): unknown => {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`);
  return (parsed.clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined)?.keys[0].value;
};

describe('an animation\'s underlying value', () => {
  it('is the initial value where author CSS reverts the presentation attribute', () => {
    expect(firstValue('@keyframes f { to { opacity: 0.5 } } #r { opacity: revert; animation: f 1s linear forwards }',
      '<rect id="r" opacity="0.25" width="10" height="10"/>', 'r.opacity')).toBe(1);
  });

  it('is the initial one where CSS reverts a transform or geometry attribute, and the attribute under revert-layer', () => {
    const first = (word: string) => {
      const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes f { to { x: 50px; transform: translate(9px, 0) } } #r { x: ${word}; transform: ${word}; animation: f 1s linear forwards }</style>`
        + '<rect id="r" x="7" transform="translate(20)" width="10" height="10"/></svg>');
      expect(parsed.warnings).toEqual([]);
      return parsed.clip!.tracks.map((t) => (t as ClipSampledTrack).keys[0].value);
    };
    expect(first('revert')).toEqual([0, [0, 0, 0, 0, 1, 0, 0, 1, 0, 0]]);
    expect(first('revert-layer')).toEqual([7, [0, 0, 20, 0, 1, 0, 0, 1, 0, 0]]);
  });

  it('resolves a currentColor paint to the color it computes to', () => {
    expect(firstValue('@keyframes f { to { fill: #00f } } #r { animation: f 1s linear forwards }',
      '<rect id="r" color="red" fill="currentColor" width="10" height="10"/>', 'r.fill')).toEqual([1, 0, 0, 1]);
  });

  it('computes an inherited font-relative stroke width against the font size where it is set', () => {
    expect(firstValue('@keyframes f { to { stroke-width: 10px } } #p { animation: f 1s linear forwards }',
      '<g font-size="20" stroke-width="2em"><path id="p" d="M0 0L10 0" stroke="black"/></g>', 'p.stroke-width')).toBe(40);
  });

  const to = (prop: string, attrs: string, tag = 'rect'): unknown =>
    firstValue('', `<svg width="200" height="100"><${tag} id="r" width="80" height="40" ${attrs}><animate attributeName="${prop}" to="50" dur="1s"/></${tag}></svg>`, `r.${prop}`);

  it('is the length a shape is drawn with, where CSS rejects its declaration', () => {
    expect(to('x', 'x="10" style="x:30"')).toBe(10);
    expect(to('x', 'x="10" style="x:30px"')).toBe(30);
    expect(to('x1', 'x1="10" style="x1:30px"', 'line')).toBe(10);
  });

  it('is the other axis\'s radius where a shape gives one alone, a percentage of the axis it is written for', () => {
    expect(to('ry', 'rx="6"')).toBe(6);
    expect(to('rx', 'ry="7" rx="auto"', 'ellipse')).toBe(7);
    expect(to('ry', 'rx="10%"')).toBe(20);
    expect(to('ry', 'rx="6" ry="3"')).toBe(3);
  });

  it('is the plain number the drawing takes a length, a font size, or an opacity as, in CSS and in SMIL', () => {
    const cases: [prop: string, set: string, end: string, value: number, tag?: string][] = [
      ['font-size', '1in', '48px', 96, 'text'], ['font-size', '150%', '48px', 24, 'text'], ['font-size', 'large', '48px', 18, 'text'],
      ['opacity', '150%', '0', 1], ['fill-opacity', '-1', '0', 0], ['stroke-opacity', '7', '0', 1],
      ['stroke-width', '1in', '4px', 96], ['stroke-dashoffset', '1in', '4px', 96], ['stroke-miterlimit', '8', '4', 8],
      ['x', '1in', '4px', 96, 'image'], ['x', '1in', '4px', 96, 'text'], ['y', '50%', '4px', 50, 'image'],
    ];
    for (const [prop, set, end, value, tag = 'rect'] of cases) {
      const body = (inner: string) => `<svg width="200" height="100"><${tag} id="r" href="a.png" ${prop}="${set}" width="80" height="40">${inner}</${tag}></svg>`;
      const label = tag === 'text' ? 'Hi' : '';
      expect(firstValue(`@keyframes f { to { ${prop}: ${end} } } #r { animation: f 1s linear forwards }`, body(label), `r.${prop}`), `CSS ${tag} ${prop} ${set}`).toBe(value);
      expect(firstValue('', body(`${label}<animate attributeName="${prop}" to="${end}" dur="1s"/>`), `r.${prop}`), `SMIL ${tag} ${prop} ${set}`).toBe(value);
    }
  });

  it('is 0 for a radius neither axis gives', () => {
    expect(to('rx', '')).toBe(0);
  });

  it('is the parent\'s length where CSS sets a shape\'s to inherit', () => {
    expect(firstValue('', '<g style="x:12px"><rect id="r" x="3" style="x:inherit" width="8" height="4"><animate attributeName="x" to="50" dur="1s"/></rect></g>', 'r.x')).toBe(12);
  });
});
