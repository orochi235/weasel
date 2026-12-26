import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose, type Scene, type SceneDocument,
} from '@weasel-js/core';
import { createLatest, createPart } from '@weasel-js/registry';
import { downloadBlob, pickFile } from '@weasel-js/storage';
import type { StoatData, StoatLayer } from './model';
import { withTextLabels } from '../26-text/label';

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
 *  happened, for the status line, or `null` when a file chosen later has taken its place. `loaded` is called once the
 *  document is in the scene, whatever its history then does, and never for a canceled picker, a file that fails to
 *  decode, or an Open a later one has taken the place of: the moment to clear what belonged to the document before. */
export async function openFromFile(scene: StoatScene, loaded?: () => void): Promise<string | null> {
  const file = await pickFile('.json,application/json');
  if (!file) return 'Nothing opened';
  // Taken once a file is chosen, so canceling a second picker leaves the first file loading.
  const isLatest = opensOf(scene).take();
  let saved: SceneDocument<StoatData, StoatLayer, RectPose>;
  try {
    const text = await file.text();
    if (!isLatest()) return null;
    saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(text));
    // A label saved before Chapter 26 is upgraded to a text node's data, once the snapshot is decoded.
    scene.loadState(withTextLabels(saved.scene));
  } catch (error) {
    return isLatest() ? `Could not open ${file.name}: ${messageOf(error)}` : null;
  }
  loaded?.();
  // The document has loaded by now, whatever its history does.
  try {
    return `Opened ${file.name}, history ${restorePairedHistory(scene, saved.history).status}`;
  } catch (error) {
    return `Opened ${file.name}, without its history: ${messageOf(error)}`;
  }
}
