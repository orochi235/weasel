import { useMemo, type ReactElement } from 'react';
import { buildFunctionLayer, type FunctionLayerOptions, type FunctionLayerState } from './createFunctionLayer';
import { useLatest } from '@weasel-js/react';
import { CustomLayer, type LayerStateProps } from './CustomLayer';

/** Props for {@link FunctionLayer}: a function layer's configuration, and its state. */
export interface FunctionLayerProps extends FunctionLayerOptions, LayerStateProps<FunctionLayerState> {}

/**
 * A curve through control points, as a child of a `LayeredCurveEditor` or `CurveEditor`: drag anchors, click to
 * insert, right-click to delete. Built by {@link createFunctionLayer}; `functionLayerState(points)` starts its state.
 */
export function FunctionLayer({ state, onInput, onChange, onCancel, ...cfg }: FunctionLayerProps): ReactElement {
  const {
    id, domain, endpoints, interpolation, constrain, addPointMode, minPoints, maxPoints,
    curve, fill, hideNonInteractive, renderAnchor, interactive, xClamp, label,
  } = cfg;
  const latest = useLatest(cfg);
  const layer = useMemo(() => buildFunctionLayer({
    id, domain, endpoints, interpolation, constrain, addPointMode, minPoints, maxPoints,
    curve, fill, hideNonInteractive, renderAnchor, interactive, xClamp, label,
  }, () => latest.current), [
    latest,
    id, domain, endpoints, interpolation, constrain, addPointMode, minPoints, maxPoints,
    curve, fill, hideNonInteractive, renderAnchor, interactive, xClamp, label,
  ]);
  return <CustomLayer layer={layer} state={state} onInput={onInput} onChange={onChange} onCancel={onCancel} />;
}
