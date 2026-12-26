import {
  decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose, type Scene, type SceneDocument,
} from '@weasel-js/core';
import { createLatest, createPart } from '@weasel-js/registry';
import { downloadBlob, pickFile } from '@weasel-js/storage';
import type { StoatData, StoatLayer } from './model';
import { upgradeSaved } from '../26-text/saved';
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

/** Each scene's Opens, so that the document asked for last is the one that stays. `latest` settles two files still
 *  being read. `asks` numbers each thing that asks for a document, in order: an Open starting, its file chosen, a New
 *  or Open large document. `replacedBy` is the number of the ask behind the newest document put in the scene's place,
 *  so an Open whose picker is still up can tell whether a document asked for after it began has taken its place. */
const opensOf = createPart((_scene: StoatScene) => ({ latest: createLatest(), asks: 0, replacedBy: 0 }));

/** Gives up on any Open still under way for the scene, its picker up or its file being read: a document put in its
 *  place another way is the newer one. */
export function dropOpens(scene: StoatScene): void {
  const opens = opensOf(scene);
  opens.replacedBy = ++opens.asks;
  opens.latest.drop();
}

/** Asks for a file, loads it into the scene in place, then puts back the history saved with it. Answers what
 *  happened, or `null` when a document asked for later has taken its place. */
export async function openFromFile(scene: StoatScene): Promise<Opened | null> {
  const opens = opensOf(scene);
  // Opening a picker replaces nothing, so canceling a second picker leaves the first file loading. A document asked
  // for after this Open began, and put in the scene's place while its picker was up, is the newer one; one asked for
  // earlier that finished loading meanwhile is not.
  const began = ++opens.asks;
  const file = await pickFile('.json,application/json');
  if (opens.replacedBy > began) return null;
  if (!file) return { loaded: false, status: 'Nothing opened' };
  const chosen = ++opens.asks;
  // Taken once a file is chosen: of two files still being read, the one chosen last loads.
  const isLatest = opens.latest.take();
  let saved: SceneDocument<StoatData, StoatLayer, RectPose>;
  try {
    const text = await file.text();
    if (!isLatest()) return null;
    saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(text));
    // A link saved before Chapter 25 is made a follower of its boxes, and a label saved before Chapter 26 a text
    // node's data, once the snapshot is decoded; then a link or a box saved before this chapter a connector or a
    // participant.
    scene.loadState(withDiagramParts(upgradeSaved(saved.scene)));
    opens.replacedBy = Math.max(opens.replacedBy, chosen);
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
