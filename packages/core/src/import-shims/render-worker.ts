// `@weasel-js/core/render-worker` — what a render worker's module imports: the host that paints a
// scene into the canvas `<SceneViewCanvas worker>` hands it. Kept off the main entry so a worker
// bundle reaches no component and no stylesheet.
export { hostSceneRender, serveSceneRender } from '../canvas/renderWorker/serveSceneRender';
export type { RenderPort, SceneRenderServeOptions } from '../canvas/renderWorker/serveSceneRender';
export type { SceneMirrorOptions } from '../canvas/renderWorker/sceneMirror';
export type { WorkerAnimation, WorkerAnimationContext } from '../canvas/renderWorker/workerAnimations';
// What a worker module paints a node with: the page's painters registered again in the worker's
// realm (one module instance with the host's, so the host paints with them), the default `drawOne`
// a worker's own can defer to, and its bounds: a wrapping `drawOne` is not `defaultDrawOne`, so it
// keeps culling only by passing `paintBounds: defaultPaintBounds` itself.
export { refreshNodeShapes, registerNodeShape } from '../canvas/NodeShape';
export type {
  NodeInk, NodeInkCtx, NodePaintCtx, NodeShapeEntry, NodeSilhouetteCtx, RegisterNodeShapeOptions,
} from '../canvas/NodeShape';
export { defaultDrawOne, defaultPaintBounds } from '../canvas/defaultDrawOne';
export type { PaintBoundsFn } from '../canvas/paintCull';
