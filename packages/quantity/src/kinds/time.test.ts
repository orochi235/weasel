import { describe, expect, it } from 'vitest';
import { instant, present, tag } from '../index';

const en = { locale: 'en-US' };

describe('instant', () => {
  it('shows the millisecond a ms-tagged value names', () => {
    const fields = { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23' } as const;
    const q = tag(1073741824001, instant({ fields, timeZone: 'UTC' }), 'ms');
    expect(present(q, undefined, en).text).toBe('13:37:04.001');
  });
});
