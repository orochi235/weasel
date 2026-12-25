export {
  CurveEditor,
  type CurveEditorProps,
} from './CurveEditor';

export {
  type ControlPoint,
  type CurveDomain,
  type EndpointMode,
  type AddPointMode,
  type FillSettings,
  type CurveSettings,
  type AnchorRenderCtx,
  createFunctionLayer,
  functionLayerState,
  type FunctionLayerOptions,
  type FunctionLayerState,
} from './createFunctionLayer';

export {
  createKeyframeLayer,
  keyframeLayerState,
  applyKeyframeDrag,
  type KeyframeDrag,
  type KeyframeDragResult,
  type KeyframeDragTarget,
  type KeyframeLayerOptions,
  type KeyframeLayerState,
} from './createKeyframeLayer';

export { attract } from '@weasel-js/ui-input';

export {
  LayeredCurveEditor,
  type LayeredCurveEditorProps,
} from './LayeredCurveEditor';

export { FunctionLayer, type FunctionLayerProps } from './FunctionLayer';
export { KeyframeLayer, type KeyframeLayerProps } from './KeyframeLayer';
export { CustomLayer, type CustomLayerProps, type LayerStateProps } from './CustomLayer';

export type {
  CurveLayer,
  LayerCtx,
  LayerRenderCtx,
  LayerHit,
  LayerGesture,
  EmptyDownArgs,
  KeyDownArgs,
  ModelPoint,
  PlotPoint,
} from './layerTypes';

export {
  createSetCurveOp,
  type SetCurveAdapter,
  type CreateSetCurveOpArgs,
} from './setCurveOp';


export { POINT_PLOTTER_PROPS } from './presets';
