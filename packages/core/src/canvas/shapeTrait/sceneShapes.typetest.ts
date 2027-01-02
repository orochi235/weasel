import type { View } from 'core/viewport/view';
import type { NodePaintCtx } from './nodeShapeTypes';
import { withSceneShapes } from './sceneShapes';

declare const scene: object;
declare const needsResource: (node: object, pose: object, view: View, ctx?: NodePaintCtx & { resource: object }) => void;

// @ts-expect-error Scene painter wiring cannot supply a required custom resource.
withSceneShapes(scene, needsResource);
