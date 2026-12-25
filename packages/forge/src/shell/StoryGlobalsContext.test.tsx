import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { GlobalDeclarations } from './globals';
import { GlobalDeclarationsContext, StoryGlobalsContext, usePinnedGlobals, useTrialGlobals } from './StoryGlobalsContext';

const declarations: GlobalDeclarations = {
  font: { label: 'Font', default: 'oswald', options: [{ value: 'oswald', label: 'Oswald' }, { value: 'inter', label: 'Inter' }] },
};

describe('usePinnedGlobals', () => {
  it('follows the lab over a restored pin whose value the declaration no longer offers', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StoryGlobalsContext.Provider value={{ font: 'oswald' }}>
        <GlobalDeclarationsContext.Provider value={declarations}>{children}</GlobalDeclarationsContext.Provider>
      </StoryGlobalsContext.Provider>
    );
    expect(renderHook(() => usePinnedGlobals({ font: 'comic' }), { wrapper }).result.current).toEqual({ font: 'oswald' });
    expect(renderHook(() => usePinnedGlobals({ font: 'inter' }), { wrapper }).result.current).toEqual({ font: 'inter' });
  });
});

describe('useTrialGlobals', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StoryGlobalsContext.Provider value={{ font: 'oswald', mode: 'light' }}>
      <GlobalDeclarationsContext.Provider value={declarations}>{children}</GlobalDeclarationsContext.Provider>
    </StoryGlobalsContext.Provider>
  );

  it('lays the story’s own globals over the lab’s and the pins', () => {
    const { result } = renderHook(() => useTrialGlobals({ font: 'inter' }, { mode: 'dark' }), { wrapper });
    expect(result.current).toEqual({ font: 'inter', mode: 'dark' });
    expect(renderHook(() => useTrialGlobals({ font: 'inter' }, undefined), { wrapper }).result.current).toEqual({ font: 'inter', mode: 'light' });
  });

  it('lays them over a copy’s base in place of the lab’s and the pins', () => {
    const { result } = renderHook(() => useTrialGlobals({ font: 'inter' }, { mode: 'dark' }, { font: 'oswald', mode: 'paper' }), { wrapper });
    expect(result.current).toEqual({ font: 'oswald', mode: 'dark' });
  });
});
