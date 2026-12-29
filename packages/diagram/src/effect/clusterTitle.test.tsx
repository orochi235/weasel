import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ClusterTitleField, useClusterTitle } from './clusterTitle';
import type { EffectDoc } from './types';

describe('ClusterTitleField', () => {
  it('hands its text on once when the blur from its removal follows Enter before a render', () => {
    const onDone = vi.fn();
    const { getByLabelText } = render(<ClusterTitleField initial="Old" onDone={onDone} />);
    const input = getByLabelText('Group name');
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith('Old');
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
