import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose, type Scene, type SceneDocument,
} from '@weasel-js/core';
import { downloadBlob, pickFile } from '@weasel-js/storage';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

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

/** What an Open did: whether the scene now holds the file's document, and a line for the status bar. */
export interface Opened {
  loaded: boolean;
  status: string;
}

/** Asks for a file, loads it into the scene in place, then puts back the history saved with it. Answers what
 *  happened. */
export async function openFromFile(scene: StoatScene): Promise<Opened> {
  const file = await pickFile('.json,application/json');
  if (!file) return { loaded: false, status: 'Nothing opened' };
  let saved: SceneDocument<StoatData, StoatLayer, RectPose>;
  try {
    saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(await file.text()));
    scene.loadState(saved.scene);
  } catch (error) {
    return { loaded: false, status: `Could not open ${file.name}: ${messageOf(error)}` };
  }
  // The document has loaded by now, whatever its history does.
  try {
    return { loaded: true, status: `Opened ${file.name}, history ${restorePairedHistory(scene, saved.history).status}` };
  } catch (error) {
    return { loaded: true, status: `Opened ${file.name}, without its history: ${messageOf(error)}` };
  }
}
