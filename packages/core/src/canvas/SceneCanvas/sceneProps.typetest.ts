import type { SceneCanvasSceneProps } from './sceneProps';

type SceneProp = SceneCanvasSceneProps<unknown, string, unknown>['scene'];
const json: SceneProp = { version: 3, systemLayers: [{ id: 'main' }], nodes: [] };
// @ts-expect-error loadScene refuses a snapshot with no systemLayers
const layerless: SceneProp = { version: 3, nodes: [] };
void json; void layerless;
