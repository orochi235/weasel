import { solid, solidStroke } from '@weasel-js/paint';
import {
  type AddNodeSpec, asNodeId, createScene, decodeSnapshot, isSerializedScene, onePage, type PagesDoc, type SavedScene,
  type SerializedDoc,
} from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { adoptSnapshotPages, docFromSnapshot, paperSize, readStored, savedAtOf } from '@weasel-js/editor';
import { BACKGROUND_KEY } from './docBackground';
import { isDefaultBackground, loadDoc } from './docPersistence';
import { DRAW_LAYERS, DRAW_REGISTRY, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { DRAW_LOAD_OPTIONS, nodeSpecsFromSnapshot } from './persistence';
import { sessionRecords } from './sessionRecords';

export const LS_KEY = 'weaseldraw:scene-v1';

/** Where a second undo stack, the mode machine's, was saved before it moved onto the scene's. */
export const LEGACY_HISTORY_KEY = 'weaseldraw:history-v1';

type DrawSnapshot = SavedScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>;
type DrawSpec = AddNodeSpec<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>;

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Restore the persisted scene (if any) from the session's records, shaped for
 *  `useScene`'s full-form call signature: the full tree, page run and pages
 *  included, so groups, nesting and pages survive a reload. A drawing saved
 *  before its pages were nodes loads with them as nodes. Best-effort: any
 *  parse error, or a drawing draw's scene cannot hold, yields a fresh starter scene, one page with one example
 *  rectangle on it, so the canvas isn't empty on first run. */
export function loadInitial(): DrawSpec[] {
  return readStored(LS_KEY, (value) => specsOf(savedScene(value)), starterScene, sessionRecords());
}

/** The persisted scene's document values, or `undefined` for none. Its pages are nodes, not among them. A
 *  background saved beside the scene, as one was before it was the scene's, is taken in only for a scene saved
 *  before its saves were stamped (`savedAtOf`) that names none, or with no saved scene at all; a stamped scene has
 *  already taken it in, and naming none is white. */
export function loadInitialDoc(): SerializedDoc | undefined {
  const entry = readStored(LS_KEY, entryOf, () => null, sessionRecords());
  if (entry === 'rejected') return undefined;
  const saved = entry?.doc;
  const legacy = loadDoc().backgroundColor;
  const takesLegacy = entry === null || (!entry.stamped && saved?.[BACKGROUND_KEY] === undefined);
  if (!takesLegacy || isDefaultBackground(legacy)) return saved;
  return { ...saved, [BACKGROUND_KEY]: legacy };
}

/** A saved drawing's document values and whether its save was stamped, or `'rejected'` where {@link loadInitial}
 *  rejects its nodes, so the starter scene is dressed in none of its values. `loadInitial`'s own read keeps an
 *  unreadable entry aside. */
function entryOf(value: unknown): { doc: SerializedDoc | undefined; stamped: boolean } | 'rejected' {
  try {
    const json = savedScene(value);
    specsOf(json);
    return { doc: docFromSnapshot(json), stamped: savedAtOf(value) !== undefined };
  } catch {
    return 'rejected';
  }
}

/** The pages a drawing saved before draw had pages gets: one of the paper size its document settings kept. */
export const fallbackPages = (): PagesDoc => onePage(paperSize(loadDoc().paperSize));

/** The drawing a scene entry holds, decoded. */
function savedScene(value: unknown): DrawSnapshot {
  const json = decodeSnapshot(value);
  if (!isSerializedScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>(json)) throw new Error('Not a saved drawing');
  return json;
}

/** `json` naming its layers: draw's own for one saved before its snapshots listed them. */
function withLayers(json: DrawSnapshot): DrawSnapshot {
  return { ...json, systemLayers: (json.systemLayers as DrawSnapshot['systemLayers'] | undefined) ?? DRAW_LAYERS };
}

/** `json`'s nodes, its pages among them as page nodes; a drawing saved before draw had pages gets
 *  {@link fallbackPages}. The pages are built in a scene of the drawing's layers. */
function specsOf(json: DrawSnapshot): DrawSpec[] {
  return nodeSpecsFromSnapshot(withLayers(json), DRAW_REGISTRY, fallbackPages(), DRAW_LAYERS);
}

/** A decoded drawing with its pages as page nodes, as a reload opens it: one saved with them as the
 *  `core:pages` value or without any, as a recording's baseline may be, is rebuilt with them. */
export function pagedDrawing(json: DrawSnapshot): DrawSnapshot {
  return adoptSnapshotPages(withLayers(json), DRAW_REGISTRY, { ...DRAW_LOAD_OPTIONS, pages: fallbackPages() });
}

function starterScene(): DrawSpec[] {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({
    systemLayers: DRAW_LAYERS,
    initial: [{
      kind: 'mark' as const,
      layer: 'default' as WeaselDrawLayer,
      pose: { x: 80, y: 80, width: 160, height: 100 },
      data: {
        path: rectPath(80, 80, 160, 100),
        fill: { paint: solid('#7ab8d4') },
        stroke: solidStroke('#0a3654', 2),
        label: 'Welcome',
      },
      id: asNodeId('starter-1'),
    }],
  });
  return specsOf(scene.toJSON());
}

export const SCENE_HISTORY_KEY = 'weaseldraw:scene-history-v1';
