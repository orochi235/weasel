import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '@weasel-js/theme/react';
import { useAppearance } from './appearance';

describe('useAppearance', () => {
  it('renders nothing for a component given no axis', () => {
    expect(renderHook(() => useAppearance({})).result.current).toEqual({});
  });

  it('marks each axis it is given', () => {
    const { result } = renderHook(() => useAppearance({ stance: 'debug', grade: 'warn', emphasis: 'low' }));
    expect(result.current).toMatchObject({ 'data-stance': 'debug', 'data-grade': 'warn', 'data-emphasis': 'low' });
  });

  it('writes the grade token and the emphasis color as inherited properties', () => {
    const { result } = renderHook(() => useAppearance({ grade: 'danger', emphasis: 'high' }));
    expect(result.current.style).toEqual({
      '--wzl-grade': 'var(--wzl-danger)',
      '--_emphasis': 'high',
      '--wzl-emphasis-fg': 'var(--wzl-accent-fg)',
    });
  });

  it('resolves a palette index to the tint ref', () => {
    const { result } = renderHook(() => useAppearance({ tint: 2 }));
    expect(result.current['data-tint']).toBe('2');
    expect(result.current.style?.['--wzl-tint' as never]).toBeDefined();
  });

  it('marks a tint that reads the accent, and no other', () => {
    const marked = (tint: Parameters<typeof useAppearance>[0]['tint']) =>
      renderHook(() => useAppearance({ tint })).result.current['data-tint-accent'];
    expect(marked({ ref: 'accent' })).toBe('');
    expect(marked({ ref: 'accent-strong' })).toBe('');
    expect(marked({ space: 'srgb', coords: [0, 0, 1] })).toBeUndefined();
  });

  it('reads a numeric tint from the tint list, past a palette entry named tint', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ThemeProvider tints={['#112233', '#445566']} palette={{ entries: [{ name: 'tint', color: { space: 'srgb', coords: [1, 0, 0] } }] }}>
        {children}
      </ThemeProvider>
    );
    const { result } = renderHook(() => useAppearance({ tint: 0 }), { wrapper });
    expect(result.current.style?.['--wzl-tint' as never]).toBe('#112233');
  });
});
