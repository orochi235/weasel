import { describe, expect, it } from 'vitest';
import { describeIssue, ratioText } from './issues';

describe('describeIssue', () => {
  it('says an entry varies by an undeclared axis, rather than naming an empty value', () => {
    expect(describeIssue({ kind: 'missing-axis-value', path: 'pins.x', axis: 'tone', value: '' })).toBe('pins.x varies by tone, an axis the theme does not declare');
    expect(describeIssue({ kind: 'missing-axis-value', path: 'pins.x', axis: 'mode', value: 'dim' })).toBe('pins.x has no value for mode=dim');
  });

  it('rounds a failing contrast down, so it never reads as reaching its minimum', () => {
    expect(describeIssue({ kind: 'check-failed', token: 'fg', against: 'surface', min: 4.5, ratio: 4.497 })).toBe('fg reaches 4.49:1 against surface, under 4.5:1');
    expect(describeIssue({ kind: 'contrast-unmet', token: 'fg', min: 4.5, against: ['surface'], picked: '500', ratio: 4.4999 })).toBe(
      'fg: no step reaches 4.5:1 against surface; using 500 at 4.49:1',
    );
  });

  it('writes a passing ratio to the nearest hundredth', () => {
    expect(ratioText(4.506, 4.5)).toBe('4.51');
    expect(ratioText(4.497, 4.5)).toBe('4.49');
  });
});
