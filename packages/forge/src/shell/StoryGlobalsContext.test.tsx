import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { GlobalDeclarations } from './globals';
import { GlobalDeclarationsContext, StoryGlobalsContext, useTrialGlobals } from './StoryGlobalsContext';

const declarations: GlobalDeclarations = {
  font: { label: 'Font', default: 'oswald', options: [{ value: 'oswald', label: 'Oswald' }, { value: 'inter', label: 'Inter' }] },
};

describe('useTrialGlobals', () => {
  it('follows the lab over a restored pin whose value the declaration no longer offers', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StoryGlobalsContext.Provider value={{ font: 'oswald' }}>
        <GlobalDeclarationsContext.Provider value={declarations}>{children}</GlobalDeclarationsContext.Provider>
      </StoryGlobalsContext.Provider>
    );
    expect(renderHook(() => useTrialGlobals({ font: 'comic' }), { wrapper }).result.current).toEqual({ font: 'oswald' });
    expect(renderHook(() => useTrialGlobals({ font: 'inter' }), { wrapper }).result.current).toEqual({ font: 'inter' });
  });
});
