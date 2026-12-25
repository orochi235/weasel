import { asNodeId, decodeSceneDocument, loadScene, type RectPose, type Scene } from '@weasel-js/core';
import type { StoatData, StoatLayer } from '../47-diagram/model';
import saved from './stoat.json';

/** A Stoat document, as the viewer shows one. */
export type ViewerScene = Scene<StoatData, StoatLayer>;

/** The saved document's boxes, by the ids it gives them. */
export const ID = { start: asNodeId('start'), work: asNodeId('work'), done: asNodeId('done') };

/** The saved document, opened as a new scene. The file is a scene-document envelope, the form Stoat's Save writes,
 *  saved without its history. The envelope is checked and decoded, and `loadScene` builds a scene from it whose
 *  history is empty. */
export function openSavedDocument(): ViewerScene {
  const { scene } = decodeSceneDocument<StoatData, StoatLayer, RectPose>(saved);
  return loadScene(scene);
}
