import { describe, expect, it } from 'vitest';
import { excused } from './a11y.known';

describe('excused', () => {
  const known = { 'color-contrast': 'every story', 'aria-input-field-name': { why: 'one story', stories: ['WithOutput'] } };

  it('sets a rule aside in every story of the file when its entry is a reason alone', () => {
    expect(excused(known, 'color-contrast', 'Stacked')).toBe(true);
  });

  it('sets a rule aside only in the stories its entry names', () => {
    expect(excused(known, 'aria-input-field-name', 'WithOutput')).toBe(true);
    expect(excused(known, 'aria-input-field-name', 'Stacked')).toBe(false);
  });

  it('sets aside no rule the file has no entry for', () => {
    expect(excused(known, 'label', 'WithOutput')).toBe(false);
    expect(excused(known, 'toString', 'WithOutput')).toBe(false);
  });
});
