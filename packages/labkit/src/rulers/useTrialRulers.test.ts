import { renderHook } from '@testing-library/react';
import { PIXELS } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { useTrialGuides } from './trialGuides';
import { useOfferedRulers } from './useTrialRulers';

describe('useOfferedRulers', () => {
  it('keeps its rulers across renders when the option is written inline', () => {
    const { result, rerender } = renderHook(() => {
      const guides = useTrialGuides(() => true);
      return useOfferedRulers({ unit: { system: PIXELS }, lengths: [10, 50] }, 'down', guides);
    });
    const first = result.current;
    expect(first).not.toBeNull();
    rerender();
    expect(result.current).toBe(first);
  });
});
