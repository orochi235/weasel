import { describe, expect, it } from 'vitest';
import { describeIssue } from './issues';

describe('describeIssue', () => {
  it('says an entry varies by an undeclared axis, rather than naming an empty value', () => {
    expect(describeIssue({ kind: 'missing-axis-value', path: 'pins.x', axis: 'tone', value: '' })).toBe('pins.x varies by tone, an axis the theme does not declare');
    expect(describeIssue({ kind: 'missing-axis-value', path: 'pins.x', axis: 'mode', value: 'dim' })).toBe('pins.x has no value for mode=dim');
  });
});
