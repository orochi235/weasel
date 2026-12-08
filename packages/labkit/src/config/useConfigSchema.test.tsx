import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { useConfigSchema } from './useConfigSchema';

describe('useConfigSchema', () => {
  it('resolves a config assigned to the same instrument again', () => {
    const instrument = { config: f.schema({ size: f.number(1) }) } as unknown as Parameters<
      typeof useConfigSchema
    >[0];
    const { result, rerender } = renderHook(() => useConfigSchema(instrument));
    expect(Object.keys(result.current.group.children)).toEqual(['size']);
    instrument.config = f.schema({ angle: f.number(0) });
    rerender();
    expect(Object.keys(result.current.group.children)).toEqual(['angle']);
  });
});
