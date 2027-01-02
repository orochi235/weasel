import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ClusterTitleField, useClusterTitle } from './clusterTitle';
import type { EffectDoc } from './types';

describe('ClusterTitleField', () => {
  it('finishes once when the blur from its removal follows Enter before a render', () => {
    const onDone = vi.fn();
    const { getByLabelText } = render(<ClusterTitleField initial="Old" onDone={onDone} />);
    const input = getByLabelText('Group name');
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(null);
  });

});

describe('useClusterTitle', () => {
  it('reports no rename when Enter keeps a label that only differs by its surrounding spaces', () => {
    const doc: EffectDoc = {
      pipeline: { stages: [{ id: 'a', title: 'A' }], wires: [], clusters: [{ id: 'g', label: ' Mix ', members: ['a'] }] },
      places: {},
    };
    const onChange = vi.fn();
    const { result } = renderHook(() => useClusterTitle(doc, 'nodeGraph', 'g', () => {}, onChange, 'title-copy'));
    expect(result.current?.[0]?.target).toBe('title-copy');
    const { getByLabelText } = render(<>{result.current![0]!.content}</>);
    act(() => { getByLabelText('Group name').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(onChange).not.toHaveBeenCalled();
  });
});

it('preserves a concurrent title change when an untouched field blurs', () => {
  const doc = (label: string): EffectDoc => ({
    pipeline: { stages: [], wires: [], clusters: [{ id: 'g', members: [], label }] }, places: {},
  });
  const onChange = vi.fn();
  const { result, rerender } = renderHook(({ label }) => useClusterTitle(doc(label), 'nodeGraph', 'g', () => {}, onChange),
    { initialProps: { label: 'Draft' } });
  const field = render(<>{result.current![0]!.content}</>);
  rerender({ label: 'Review' });
  field.rerender(<>{result.current![0]!.content}</>);
  act(() => { field.getByLabelText('Group name').dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(onChange).not.toHaveBeenCalled();
});
