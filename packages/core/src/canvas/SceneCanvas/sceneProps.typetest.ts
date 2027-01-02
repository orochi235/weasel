import type { SceneCanvasSceneProps } from './sceneProps';

type SceneProp = SceneCanvasSceneProps<unknown, string, unknown>['scene'];
const json: SceneProp = { version: 3, systemLayers: [{ id: 'main' }], nodes: [] };
// @ts-expect-error loadScene refuses a snapshot with no systemLayers
const layerless: SceneProp = { version: 3, nodes: [] };
void json; void layerless;

type PageLayers = import('./props').SceneCanvasLayers<{ id: string }, unknown>;
// @ts-expect-error SceneCanvas reads clips from scene nodes.
const paintOnlyClip: PageLayers = { scene: { clipOf: () => null } };
// @ts-expect-error SceneCanvas resolves the scene's derived paths.
const paintOnlyPath: PageLayers = { scene: { derivedPathOf: () => null } };
// @ts-expect-error SceneCanvas resolves visibility from the scene and its overrides.
const paintOnlyFlags: PageLayers = { scene: { flagsOf: () => null } };
// @ts-expect-error SceneCanvas uses the scene's painter registry.
const paintOnlyRegistry: PageLayers = { scene: { shapes: {} as import('../shapeTrait/NodeShape').NodeShapes } };
void paintOnlyClip; void paintOnlyPath; void paintOnlyFlags; void paintOnlyRegistry;
