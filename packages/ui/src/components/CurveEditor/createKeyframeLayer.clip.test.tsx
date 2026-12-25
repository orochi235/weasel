import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { keyframeLayerState } from './createKeyframeLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { KeyframeLayer } from './KeyframeLayer';

// A 200×100 plot over t 0..1000, value 0..10: x = t / 5, y = 100 - value * 10. The last two keys sit past the right
// edge, and the second far above the plot.
const KEYS = [{ t: 0, value: 0 }, { t: 500, value: 30 }, { t: 1200, value: 0 }, { t: 1400, value: 5 }];

function editor(clip: boolean, xRange: readonly [number, number] = [0, 1000]) {
  return (
    <LayeredCurveEditor width={200} height={100} xRange={xRange} yRange={[0, 10]} history={false}>
      <KeyframeLayer label="x" clip={clip} state={keyframeLayerState(KEYS)} onInput={() => {}} />
    </LayeredCurveEditor>
  );
}

const keys = () => [...document.querySelectorAll('[data-keyframe-index]')];
const segments = () => [...document.querySelectorAll('[data-segment-index]')];

describe('a keyframe layer past its plot', () => {
  it('keeps marks drawn past the plot in the tab order when not clipped', () => {
    render(editor(false));
    expect(keys().map((k) => k.getAttribute('tabindex'))).toEqual(['0', '0', '0', '0']);
    expect(keys().some((k) => k.hasAttribute('data-off-plot'))).toBe(false);
    expect(segments().map((k) => k.getAttribute('tabindex'))).toEqual(['0', '0', '0']);
  });

  it('takes marks the clip cuts away out of the tab order', () => {
    render(editor(true));
    expect(keys().map((k) => k.getAttribute('tabindex'))).toEqual(['0', '0', '-1', '-1']);
    expect(keys().map((k) => k.getAttribute('data-off-plot'))).toEqual([null, null, 'true', 'true']);
    // The second segment runs off the edge, so part of it is drawn; the third is cut away whole.
    expect(segments().map((k) => k.getAttribute('tabindex'))).toEqual(['0', '0', '-1']);
  });

  it('draws every key where a collapsed range projects it, clipped or not', () => {
    render(editor(true, [2, 2]));
    expect(keys().map((k) => k.getAttribute('tabindex'))).toEqual(['0', '0', '0', '0']);
    expect(keys().some((k) => k.hasAttribute('data-off-plot'))).toBe(false);
  });

});
