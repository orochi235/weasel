import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import type { Keyframe } from '@weasel-js/animator';
import { keyframeLayerState, type KeyframeLayerState } from './createKeyframeLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { KeyframeLayer } from './KeyframeLayer';

type Commit = (next: KeyframeLayerState) => void;

function Controlled({ keys, onCommit }: { keys: readonly Keyframe<number>[]; onCommit: Commit }): ReactElement {
  const [state, setState] = useState(() => keyframeLayerState(keys));
  return (
    <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
      <KeyframeLayer label="x" step={{ x: 100 }} state={state} onInput={setState} onChange={onCommit} />
    </LayeredCurveEditor>
  );
}

/** A consumer that declines every edit, drawing the keys it was given. */
function Declining({ keys, onCommit }: { keys: readonly Keyframe<number>[]; onCommit: Commit }): ReactElement {
  return (
    <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
      <KeyframeLayer label="x" step={{ x: 200 }} state={keyframeLayerState(keys)} onChange={onCommit} />
    </LayeredCurveEditor>
  );
}

const mark = (i: number) => document.querySelector(`[data-keyframe-index="${i}"]`) as SVGElement;

describe('focus on a key an arrow moves past its neighbor', () => {
  it('follows the key, so the next press moves the same key', async () => {
    const onCommit = vi.fn();
    render(<Controlled keys={[{ t: 400, value: 1 }, { t: 450, value: 2 }, { t: 1000, value: 3 }]} onCommit={onCommit} />);
    mark(0).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    await waitFor(() => expect(document.activeElement).toBe(mark(1)));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    const last = onCommit.mock.calls[1][0] as KeyframeLayerState;
    expect(last.keys.map((k) => [k.t, k.value])).toEqual([[450, 2], [600, 1], [1000, 3]]);
  });

  it('follows the key before the next frame, so a second press right after the first moves the same key', () => {
    const onCommit = vi.fn();
    render(<Controlled keys={[{ t: 400, value: 1 }, { t: 450, value: 2 }, { t: 1000, value: 3 }]} onCommit={onCommit} />);
    mark(0).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(mark(1));
    const last = onCommit.mock.calls[1][0] as KeyframeLayerState;
    expect(last.keys.map((k) => [k.t, k.value])).toEqual([[450, 2], [600, 1], [1000, 3]]);
  });

  it('stays on the key when the consumer declines the edit', async () => {
    const onCommit = vi.fn();
    render(<Declining keys={[{ t: 400, value: 1 }, { t: 500, value: 2 }]} onCommit={onCommit} />);
    mark(0).focus();
    fireEvent.keyDown(mark(0), { key: 'ArrowRight' });
    expect(onCommit).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(document.activeElement).toBe(mark(0));
  });
});
