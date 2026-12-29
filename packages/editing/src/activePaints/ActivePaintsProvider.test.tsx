import { describe, it, expect } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ActivePaintsProvider, useActivePaints } from './ActivePaintsProvider';
import { createActivePaints, DEFAULT_ACTIVE_PAINTS } from './activePaints';
import { createToolOptionValues, SHARED_TOOL_OPTIONS } from '@weasel-js/routing';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

function Consumer() {
  return <span data-testid="focus">{useActivePaints().focused}</span>;
}

describe('ActivePaintsProvider', () => {
  it('useActivePaints reads the focus from the surrounding provider', () => {
    const { getByTestId } = render(<ActivePaintsProvider initialFocus="stroke"><Consumer /></ActivePaintsProvider>);
    expect(getByTestId('focus').textContent).toBe('stroke');
  });

  it('defaults the focus to the fill', () => {
    const { getByTestId } = render(<ActivePaintsProvider><Consumer /></ActivePaintsProvider>);
    expect(getByTestId('focus').textContent).toBe('fill');
  });

  it('useActivePaints throws outside a provider', () => {
    const orig = console.error;
    console.error = () => {};
    try {
      expect(() => render(<Consumer />)).toThrow(/ActivePaintsProvider/);
    } finally {
      console.error = orig;
    }
  });

  it('re-renders on an edit made through the paints it was given', () => {
    const paints = createActivePaints();
    const { result } = renderHook(() => useActivePaints(), {
      wrapper: ({ children }: { children: ReactNode }) => <ActivePaintsProvider paints={paints}>{children}</ActivePaintsProvider>,
    });
    act(() => { paints.swapFocus(); paints.setFocusedColor('#123456'); });
    expect(result.current.focused).toBe('stroke');
    expect(result.current.stroke).toEqual({ color: '#123456' });
  });

  it('starts at the initial fill it is given', () => {
    const { result } = renderHook(() => useActivePaints(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ActivePaintsProvider initialFill={{ kind: 'solid', color: '#7ab8d4' }}>{children}</ActivePaintsProvider>
      ),
    });
    expect(result.current.fill).toEqual({ color: '#7ab8d4' });
  });

  it('keeps its paints, and what the none toggle took, across a rerender with new inline props', () => {
    const values = createToolOptionValues();
    const { result, rerender } = renderHook(() => useActivePaints(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ActivePaintsProvider values={values} defaults={{ fill: { color: '#ffffff' } }} initialFill={{ color: '#000000' }}>
          {children}
        </ActivePaintsProvider>
      ),
    });
    const first = result.current.toggleNone;
    act(() => { result.current.setFillColor('#0000ff'); result.current.toggleNone('fill'); });
    rerender();
    expect(result.current.toggleNone).toBe(first);
    act(() => { result.current.toggleNone('fill'); });
    expect(result.current.fill).toEqual({ color: '#0000ff' });
  });

  it('writes nothing into the shared values from a render that never commits', () => {
    const values = createToolOptionValues();
    renderThenAbandon(false, true, (shown) =>
      shown ? <ActivePaintsProvider values={values} initialFill={{ color: '#123456' }}>{null}</ActivePaintsProvider> : null);
    expect(values.get(SHARED_TOOL_OPTIONS).fill).toBeUndefined();
  });

  it('seeds a replacement store with the defaults from the same render', () => {
    const red = { color: '#ff0000' };
    const blue = { color: '#0000ff' };
    const first = createToolOptionValues();
    const next = createToolOptionValues();
    function Swatch() {
      return <span data-testid="swatch">{JSON.stringify(useActivePaints().fill)}</span>;
    }
    const { rerender, getByTestId } = render(
      <ActivePaintsProvider values={first} defaults={{ fill: red }}><Swatch /></ActivePaintsProvider>,
    );
    rerender(<ActivePaintsProvider values={next} defaults={{ fill: blue }}><Swatch /></ActivePaintsProvider>);
    expect(getByTestId('swatch').textContent).toBe(JSON.stringify(blue));
    expect(next.get(SHARED_TOOL_OPTIONS).fill).toEqual(blue);
    const withoutDefaults = createToolOptionValues();
    rerender(<ActivePaintsProvider values={withoutDefaults}><Swatch /></ActivePaintsProvider>);
    expect(withoutDefaults.get(SHARED_TOOL_OPTIONS).fill).toEqual(DEFAULT_ACTIVE_PAINTS.fill);
  });

  it('seeds the shared values once it commits', () => {
    const values = createToolOptionValues();
    render(<ActivePaintsProvider values={values} initialFill={{ color: '#123456' }}>{null}</ActivePaintsProvider>);
    expect(values.get(SHARED_TOOL_OPTIONS).fill).toEqual({ color: '#123456' });
  });
});
