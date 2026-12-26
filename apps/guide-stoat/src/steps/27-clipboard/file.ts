import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose, type Scene, type SceneDocument,
} from '@weasel-js/core';
import { createLatest, createPart } from '@weasel-js/registry';
import { downloadBlob, pickFile } from '@weasel-js/storage';
import type { StoatData, StoatLayer } from './model';
import { upgradeSaved } from '../26-text/saved';

type StoatScene = Scene<StoatData, StoatLayer>;

/** The name a saved file is offered under. */
const FILE_NAME = 'stoat.json';

/** An error's message, or the thrown value as text. */
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Writes the scene and its undo history to one JSON file, and offers it as a download. */
export function saveToFile(scene: StoatScene): void {
  const text = JSON.stringify(encodeSceneDocument(scene));
  downloadBlob(new Blob([text], { type: 'application/json' }), FILE_NAME);
}

/** Each scene's Opens, so that of two files still being read, the one chosen last is the one that loads. */
const opensOf = createPart((_scene: StoatScene) => createLatest());

/** Asks for a file, loads it into the scene in place, then puts back the history saved with it. Answers what
 *  happened, for the status line, or `null` when a file chosen later has taken its place. `loaded` runs once the
 *  document is in the scene's place, for what the app keeps beside the document, and not for a load that failed. */
export async function openFromFile(scene: StoatScene, loaded: () => void = () => {}): Promise<string | null> {
  const file = await pickFile('.json,application/json');
  if (!file) return 'Nothing opened';
  // Taken once a file is chosen, so canceling a second picker leaves the first file loading.
  const isLatest = opensOf(scene).take();
  let saved: SceneDocument<StoatData, StoatLayer, RectPose>;
  try {
    const text = await file.text();
    if (!isLatest()) return null;
    saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(text));
    // A link saved before Chapter 25 is made a follower of its boxes, and a label saved before Chapter 26 a text
    // node's data, once the snapshot is decoded.
    scene.loadState(upgradeSaved(saved.scene));
  } catch (error) {
    return isLatest() ? `Could not open ${file.name}: ${messageOf(error)}` : null;
  }
  // The document has loaded by now, whatever its history does.
  loaded();
  try {
    return `Opened ${file.name}, history ${restorePairedHistory(scene, saved.history).status}`;
  } catch (error) {
    return `Opened ${file.name}, without its history: ${messageOf(error)}`;
  }
}
