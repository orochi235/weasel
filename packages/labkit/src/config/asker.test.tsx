import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type AnswerSource, useAskedSchema } from './asker';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';

const sourceAt = (version: unknown): AnswerSource => ({
  subscribe: () => () => {},
  version: () => version,
});

describe('useAskedSchema', () => {
  it('asks again when the source is replaced, even at the same version', () => {
    const schema = resolveConfigSchema(f.schema({ n: f.number(1) }));
    const first = sourceAt(0);
    const { result, rerender } = renderHook(
      ({ answers }: { answers: AnswerSource }) => useAskedSchema(schema, answers, 't1'),
      { initialProps: { answers: first } },
    );
    const before = result.current;
    rerender({ answers: first });
    expect(result.current).toBe(before);
    rerender({ answers: sourceAt(0) });
    expect(result.current).not.toBe(before);
  });
});
