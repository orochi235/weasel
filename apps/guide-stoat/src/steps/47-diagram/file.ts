import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose, type Scene, type SceneDocument,
} from '@weasel-js/core';
import { createLatest, createPart } from '@weasel-js/registry';
import { downloadBlob, pickFile } from '@weasel-js/storage';
import type { StoatData, StoatLayer } from './model';
import { withTextLabels } from '../26-text/label';
import { withDiagramParts } from './upgrade';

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

/** Each scene's Opens: tickets, so that of two files still being read the one chosen last is the one that loads, and
 *  how many times the scene has been handed another document (by New, Open large document, or an Open that loaded),
 *  so an Open still waiting on its picker or its file gives way to a document put in its place meanwhile. Opening a
 *  picker replaces nothing by itself, so canceling a second one leaves the first file loading. */
const opensOf = createPart((_scene: StoatScene) => ({ latest: createLatest(), replaced: 0 }));

/** Drops any file still being read for this scene, which is being handed another document. */
export function dropOpens(scene: StoatScene): void {
  const opens = opensOf(scene);
  opens.latest.drop();
  opens.replaced += 1;
}

/** Asks for a file, loads it into the scene in place, then puts back the history saved with it. Answers what
 *  happened, or `null` when a later Open or New has taken the file's place. */
export async function openFromFile(scene: StoatScene): Promise<Opened | null> {
  const opens = opensOf(scene);
  const asked = opens.replaced;
  const file = await pickFile('.json,application/json');
  if (!file) return { loaded: false, status: 'Nothing opened' };
  // Taken once a file is chosen, so canceling a second picker leaves the first file loading. A document put in the
  // scene's place since the picker opened is the newer one.
  const ticket = opens.latest.take();
  const isLatest = () => ticket() && opens.replaced === asked;
  if (!isLatest()) return null;
  let saved: SceneDocument<StoatData, StoatLayer, RectPose>;
  try {
    const text = await file.text();
    if (!isLatest()) return null;
    saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(text));
    // A label saved before Chapter 26 is upgraded to a text node's data, once the snapshot is decoded, and then a link
    // or a box saved before this chapter to a connector or a participant.
    scene.loadState(withDiagramParts(withTextLabels(saved.scene)));
    opens.replaced += 1;
  } catch (error) {
    if (!isLatest()) return null;
    return { loaded: false, status: `Could not open ${file.name}: ${messageOf(error)}` };
  }
  // The document has loaded by now, whatever its history does.
  try {
    return { loaded: true, status: `Opened ${file.name}, history ${restorePairedHistory(scene, saved.history).status}` };
  } catch (error) {
    return { loaded: true, status: `Opened ${file.name}, without its history: ${messageOf(error)}` };
  }
}
