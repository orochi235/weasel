import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrialIdProvider, useTrialId } from './context';

describe('useTrialId', () => {
  it('returns an empty trial id its provider gives', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <TrialIdProvider trialId="">{children}</TrialIdProvider>
    );
    const { result } = renderHook(() => useTrialId(), { wrapper });
    expect(result.current).toBe('');
  });

  it('throws outside a provider', () => {
    expect(() => renderHook(() => useTrialId())).toThrow(/inside <TrialIdProvider>/);
  });
});
