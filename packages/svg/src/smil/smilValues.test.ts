import { describe, expect, it } from 'vitest';
import { addValues, distance, numberList, smilKind, smilValue, transformValue, dashesAlike } from './smilValues';
import { parseSvg } from '../index';

describe('SMIL values', () => {
  it('reads no number past the finite range', () => {
    expect(smilValue('number', '1e999')).toBeNull();
    expect(smilValue('number', '-1e999px')).toBeNull();
    expect(numberList('4 1e999')).toBeNull();
    expect(numberList('4-1e999')).toBeNull();
    expect(transformValue('translate', '1e999 0')).toBeNull();
    expect(smilValue('number', '1e300')).toBe(1e300);
  });

  it('reads a list with an empty entry as no list, as the static attributes do', () => {
    for (const raw of ['20,,10', ',20 10', '20 10,', '20 , , 10']) {
      expect(numberList(raw)).toBeNull();
      expect(transformValue('translate', raw)).toBeNull();
    }
    expect(['20 , 10', '10-5', '1.5.5', ' 1,2 '].map(numberList)).toEqual([[20, 10], [10, -5], [1.5, 0.5], [1, 2]]);
  });

  it('drops a by animation whose sum leaves the finite range', () => {
    expect(addValues(1e308, 1e308)).toBeNull();
    expect(addValues([1, 1e308], [1, 1e308])).toBeNull();
    const result = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L9 0" stroke="#000"><animate attributeName="stroke-dashoffset" from="1e308" by="1e308" dur="1s"/></path></svg>',
    );
    expect(result.clip).toBeUndefined();
  });

  it('drops a radius animation with an infinite value, warning', () => {
    const result = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"><animate attributeName="r" values="10;1e999" dur="1s"/></circle></svg>',
    );
    expect(result.clip).toBeUndefined();
    expect(result.warnings.some((w) => w.includes('1e999'))).toBe(true);
  });

  it('reads an opacity as a number or a percentage', () => {
    expect(smilKind('fill-opacity')).toBe('opacity');
    expect(['0.5', '50%', ' 100% ', '0'].map((v) => smilValue(smilKind('opacity'), v))).toEqual([0.5, 0.5, 1, 0]);
    expect(smilValue('opacity', '%')).toBeNull();
  });

  it('reads one number or two of a filter attribute as a pair, which interpolates, adds, and accumulates', () => {
    const keysOf = (attrs: string) => {
      const { clip } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><filter id="f"><feGaussianBlur id="b" stdDeviation="1 2">'
        + `<animate attributeName="stdDeviation" dur="1s" fill="freeze" ${attrs}/></feGaussianBlur></filter></svg>`);
      return (clip?.tracks[0] as { keys: { value: unknown }[] } | undefined)?.keys.map((k) => k.value);
    };
    expect(keysOf('values="2;4 8"')).toEqual([[2, 2], [4, 8]]);
    expect(keysOf('by="3"')).toEqual([[1, 2], [4, 5]]);
    expect(keysOf('values="0;1 2" accumulate="sum" repeatCount="2"')?.at(-1)).toEqual([2, 4]);
    expect(keysOf('values="1 2 3;4"')).toBeUndefined();
    expect(['baseFrequency', 'radius'].map((name) => smilValue(smilKind(name), '0.5'))).toEqual([[0.5, 0.5], [0.5, 0.5]]);
  });

  it('animates opacity between percentages', () => {
    const { clip } = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect width="5" height="5"><animate attributeName="opacity" values="0%;100%" dur="1s" fill="freeze"/></rect></svg>',
    );
    const track = clip?.tracks[0] as { keys: { value: unknown }[] } | undefined;
    expect(track?.keys.map((k) => k.value)).toEqual([0, 1]);
  });

  it('animates a gradient stop offset between percentages', () => {
    const { clip } = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g"><stop id="s" offset="0" stop-color="red">'
      + '<animate attributeName="offset" values="0%;100%" dur="1s" fill="freeze"/></stop></linearGradient>'
      + '<rect width="5" height="5" fill="url(#g)"/></svg>',
    );
    const track = clip?.tracks.find((t) => (t as { target?: string }).target === 's.offset') as { keys: { value: unknown }[] } | undefined;
    expect(track?.keys.map((k) => k.value)).toEqual([0, 1]);
  });

  it('lets a dash animation of a solid stroke go back to solid', () => {
    const { clip } = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><path id="p" d="M0 0L10 0" stroke="#000">'
      + '<animate attributeName="stroke-dasharray" from="4 4" to="8 8" dur="1s"/></path></svg>',
    );
    const track = clip?.tracks[0] as { keys: { t: number; value: unknown }[] } | undefined;
    expect(track?.keys.at(-1)).toMatchObject({ t: 1000, value: [0, 0] });
    expect(smilValue('dashes', ' none ')).toEqual([]);
    expect(smilValue('list', 'none')).toBeNull();
  });
});

describe('SMIL values past the argument limit', () => {
  const n = 300_000;

  it('reads one compact token of many numbers', () => {
    expect(numberList('1-1'.repeat(n).replace(/1(?=1)/g, '1-'))?.length).toBe(2 * n);
  });

  it('pads a long dash track\'s none', () => {
    const values = [[], ...Array.from({ length: n }, () => [1, 2])];
    expect(dashesAlike(values, null).values[0]).toEqual([0, 0]);
  });

  it('measures the distance between long lists', () => {
    expect(distance(new Array<number>(n).fill(0), new Array<number>(n).fill(3))).toBeCloseTo(3 * Math.sqrt(n));
    expect(distance([0, 0], [1e300, 1e300])).toBeCloseTo(Math.SQRT2 * 1e300, -290);
  });
});

describe('SMIL shape lengths', () => {
  const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${body}</svg>`;
  const keysOf = (body: string) => (parseSvg(svg(body)).clip?.tracks[0] as { keys: { value: unknown }[] } | undefined)?.keys.map((k) => k.value);

  it('starts a to animation from a percentage width, resolved as the shape resolves it', () => {
    expect(keysOf('<rect width="50%" height="10"><animate attributeName="width" to="150" dur="1s" fill="freeze"/></rect>')).toEqual([100, 150]);
  });

  it('reads percentages and units in the values themselves', () => {
    expect(keysOf('<circle r="5"><animate attributeName="cx" values="10%;1in" dur="1s" fill="freeze"/></circle>')).toEqual([20, 96]);
  });
});
