import { describe, expect, it, onTestFinished } from 'vitest';
import { qty, registerDisplayKind, tag } from './index';

describe('a replacement decimal kind', () => {
  it('shows a value tagged with an unknown kind, as it shows an untagged one', () => {
    onTestFinished(registerDisplayKind({ kind: 'decimal', format: (v) => [{ type: 'number', value: `#${v}` }] }));
    expect(qty(3).text).toBe('#3');
    expect(qty(tag(3, { kind: 'someone-elses' })).text).toBe('#3');
  });
});
