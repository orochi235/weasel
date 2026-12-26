import { describe, expect, it } from 'vitest';
import { FRAME_HOOKS } from './frame';
import { fallbacksOf, stylesheet } from './hookReads.fixture';

describe('the bevel-pressed hook', () => {
  it('names every fallback a Button and a toolbar’s button read it with', () => {
    const { description } = FRAME_HOOKS.find((h) => h.name === 'bevel-pressed')!;
    const reads = [
      ...fallbacksOf(stylesheet('Button/Button.module.css'), 'bevel-pressed'),
      ...fallbacksOf(stylesheet('ActionButton/ActionButton.module.css'), 'bevel-pressed'),
    ];
    expect(reads.length).toBeGreaterThan(2);
    for (const read of reads) expect(description.replace('--btn-relief-pressed', 'var(--btn-relief-pressed)')).toContain(read);
  });
});

describe('fallbacksOf', () => {
  it('fails naming the hook where a read of it is never closed', () => {
    expect(() => fallbacksOf('.x { border: var(--wzl-field-border, 0', 'field-border')).toThrow(/--wzl-field-border .* never closed/);
  });
});
