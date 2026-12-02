import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { resolveParams, type GestureBinding } from '@weasel-js/routing';
import { icon } from '../icons.gen';
import { useStrokeClickTool, type StrokeClickToolSpec } from './strokeClickTool';

const spec: StrokeClickToolSpec = {
  id: 'snip', label: 'Snip', icon: icon('snip'), hookName: 'useSnipTool', actionId: 'snip', keybinding: { key: 'k' },
};

describe('useStrokeClickTool', () => {
  it('carries the spec’s description into its presentation', () => {
    const { result } = renderHook(() => useStrokeClickTool({ ...spec, description: 'Cut a stroke' }, {}));
    expect(result.current.presentation).toMatchObject({ label: 'Snip', description: 'Cut a stroke', group: 'path' });
  });

  it('adds radiusPx to an extra binding\'s own params', () => {
    const extras = { bindings: [{ spec: { kind: 'hover' as const }, actionId: 'snip.preview', opts: { id: 'x', params: { mode: 'x' } } }] as unknown as GestureBinding[] };
    const { result } = renderHook(() => useStrokeClickTool(spec, { radiusPx: 10 }, extras));
    const extra = result.current.bindings!.find((b) => b.actionId === 'snip.preview')!;
    expect(resolveParams(extra.opts?.params)).toEqual({ mode: 'x', radiusPx: 10 });
  });

  it('keeps one tool across renders given an inline radiusPx function, reading the latest', () => {
    let reach = 4;
    const { result, rerender } = renderHook(() => useStrokeClickTool(spec, { radiusPx: () => reach }));
    const first = result.current;
    reach = 9;
    rerender();
    expect(result.current).toBe(first);
    expect(resolveParams(first.bindings![0].opts?.params)).toEqual({ radiusPx: 9 });
  });
});
