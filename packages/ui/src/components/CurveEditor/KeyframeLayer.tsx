import { useMemo, type ReactElement } from 'react';
import { buildKeyframeLayer, type KeyframeLayerOptions, type KeyframeLayerState } from './createKeyframeLayer';
import { useLatest } from '@weasel-js/react';
import { CustomLayer, type LayerStateProps } from './CustomLayer';

/** Props for {@link KeyframeLayer}: a keyframe layer's configuration, and its state. */
export interface KeyframeLayerProps extends KeyframeLayerOptions, LayerStateProps<KeyframeLayerState> {}

/**
 * Keyframes and the easing between them, as a child of a `LayeredCurveEditor`: drag keys and bezier handles, select
 * keys and segments, step with the arrows. Built by {@link createKeyframeLayer}; `keyframeLayerState(keys)` starts its
 * state.
 */
export function KeyframeLayer({ state, onInput, onChange, onCancel, ...cfg }: KeyframeLayerProps): ReactElement {
  const { id, label, formatX, snapX, snapRadiusPx, xClamp, yClamp, step, markHold, played, clip } = cfg;
  const latest = useLatest(cfg);
  const layer = useMemo(
    () => buildKeyframeLayer({ id, label, formatX, snapX, snapRadiusPx, xClamp, yClamp, step, markHold, played, clip }, () => latest.current),
    [latest, id, label, formatX, snapX, snapRadiusPx, xClamp, yClamp, step, markHold, played, clip],
  );
  return <CustomLayer layer={layer} state={state} onInput={onInput} onChange={onChange} onCancel={onCancel} />;
}
