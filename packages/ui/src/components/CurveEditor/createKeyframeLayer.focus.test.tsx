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

describe('focus on a key an owner normalizes as it moves past its neighbor', () => {
  /** An owner that rounds each key's time to the nearest 30 as it takes an edit. */
  function Rounding({ onCommit }: { onCommit: Commit }): ReactElement {
    const [state, setState] = useState(() => keyframeLayerState([{ t: 400, value: 1 }, { t: 450, value: 2 }, { t: 1000, value: 3 }]));
    const take = (next: KeyframeLayerState): void => setState({ ...next, keys: next.keys.map((k) => ({ ...k, t: Math.round(k.t / 30) * 30 })) });
    return (
      <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
        <KeyframeLayer label="x" step={{ x: 100 }} state={state} onInput={take} onChange={(next) => { take(next); onCommit(next); }} />
      </LayeredCurveEditor>
    );
  }

  it('follows the key it moved, so the next arrow moves the same key', () => {
    const onCommit = vi.fn();
    render(<Rounding onCommit={onCommit} />);
    mark(0).focus();
    // 400 + 100 = 500 passes 450 and is taken as 510.
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(mark(1));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    const last = onCommit.mock.calls[1][0] as KeyframeLayerState;
    expect(last.keys[1].value).toBeGreaterThan(1);
    expect(last.keys[0].value).toBe(2);
  });

  it('stays on the key when a declining owner already had the new index selected', async () => {
    const onCommit = vi.fn();
    render(
      <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
        <KeyframeLayer label="x" step={{ x: 200 }} state={{ ...keyframeLayerState([{ t: 400, value: 1 }, { t: 500, value: 2 }]), selectedKey: 1 }} onChange={onCommit} />
      </LayeredCurveEditor>,
    );
    mark(0).focus();
    fireEvent.keyDown(mark(0), { key: 'ArrowRight' });
    expect(onCommit).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(document.activeElement).toBe(mark(0));
  });
});

it('keeps focus when a declined nudge proposes an occupied position', () => {
  render(<Declining keys={[{ t: 0, value: 1 }, { t: 100, value: 1 }, { t: 200, value: 1 }]} onCommit={vi.fn()} />);
  mark(0).focus();
  fireEvent.keyDown(mark(0), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(mark(0));
});

it('keeps focus after a decline followed by an unrelated key update', () => {
  const first = { t: 400, value: 1 };
  const draw = (value: number) => (
    <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
      <KeyframeLayer step={{ x: 200 }} state={{ ...keyframeLayerState([first, { t: 500, value }]), selectedKey: 1 }} onChange={() => {}} />
    </LayeredCurveEditor>
  );
  const view = render(draw(2));
  mark(0).focus();
  fireEvent.keyDown(mark(0), { key: 'ArrowRight' });
  view.rerender(draw(3));
  expect(document.activeElement).toBe(mark(0));
});
