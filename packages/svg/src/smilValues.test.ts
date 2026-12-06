import { describe, expect, it } from 'vitest';
import { numberList, smilValue, transformValue } from './smilValues';
import { parseSvg } from './index';

describe('SMIL values', () => {
  it('reads no number past the finite range', () => {
    expect(smilValue('number', '1e999')).toBeNull();
    expect(smilValue('number', '-1e999px')).toBeNull();
    expect(numberList('4 1e999')).toBeNull();
    expect(numberList('4-1e999')).toBeNull();
    expect(transformValue('translate', '1e999 0')).toBeNull();
    expect(smilValue('number', '1e300')).toBe(1e300);
  });

  it('drops a radius animation with an infinite value, warning', () => {
    const result = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"><animate attributeName="r" values="10;1e999" dur="1s"/></circle></svg>',
    );
    expect(result.clip).toBeUndefined();
    expect(result.warnings.some((w) => w.includes('1e999'))).toBe(true);
  });
});
