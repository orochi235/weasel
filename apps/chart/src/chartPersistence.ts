import {
  decodeSnapshot, isSerializedScene, parseSnapshot, replaceDoc, stringifySnapshot, type AddNodeSpec, type SavedScene,
  type SerializedDoc,
} from '@weasel-js/core';
import type { HistoryStep } from '@weasel-js/history';
import { DIAGRAM_THEME_KEY, DIAGRAM_TYPE_DOC_KEY, FLOWCHART_TYPE, diagramTypeDocValue, themeDocValue } from '@weasel-js/diagram';
import { addDocumentScene, type DocumentScene } from '@weasel-js/diagram-formats';
import { docFromSnapshot, nodeSpecsFromSnapshot, readStored } from '@weasel-js/editor';
import {
  CHART_LAYERS, CHART_PAGES, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose, type ChartScene,
} from './chartDocument';
import { CHART_DEFAULT_THEME } from './theme/themeCommands';

export const CHART_SCENE_KEY = 'weaselchart:scene-v1';
export const CHART_HISTORY_KEY = 'weaselchart:history-v1';
export const CHART_FILE_EXTENSION = '.weaselchart.json';

type ChartSpec = AddNodeSpec<ChartData, ChartLayer, ChartPose>;
type ChartSnapshot = SavedScene<ChartData, ChartLayer, ChartPose>;

/** What a saved chart holds: its nodes, its page run and pages among them, and its document values. */
export interface ChartFile {
  specs: ChartSpec[];
  doc: SerializedDoc;
}

/**
 * The chart `json` holds, its pages as page nodes, and naming {@link CHART_DEFAULT_THEME} where it names no theme: the
 * diagram kit's own readers fall back to another. One that kept its pages as the `core:pages` value is converted,
 * and one saved before charts had pages is given {@link CHART_PAGES} (`nodeSpecsFromSnapshot`).
 */
function chartOf(json: ChartSnapshot): ChartFile {
  const systemLayers = (json.systemLayers as ChartSnapshot['systemLayers'] | undefined) ?? CHART_LAYERS;
  const specs = nodeSpecsFromSnapshot(
    { ...json, systemLayers } as ChartSnapshot, CHART_REGISTRY, undefined,
    { pages: CHART_PAGES, systemLayers: CHART_LAYERS },
  );
  return { specs, doc: { [DIAGRAM_THEME_KEY]: themeDocValue(CHART_DEFAULT_THEME), ...docFromSnapshot(json) } };
}

/** A chart of diagram type `type` with nothing on its one page. */
export const emptyChart = (type: string = FLOWCHART_TYPE.id): ChartFile =>
  chartOf({ version: 3, systemLayers: CHART_LAYERS, nodes: [], doc: { [DIAGRAM_TYPE_DOC_KEY]: diagramTypeDocValue(type) } });

/** The chart as the text a `.weaselchart.json` file and the session store hold. */
export function chartToJson(scene: ChartScene): string {
  return stringifySnapshot(scene.toJSON());
}

/** The chart a decoded saved scene holds. Throws on a value that is not one, or on one chart's scene cannot hold. */
function chartFromSnapshot(json: unknown): ChartFile {
  if (!isSerializedScene<ChartData, ChartLayer, ChartPose>(json)) throw new Error('Not a saved chart');
  return chartOf(json);
}

/** The chart a saved scene holds, as `JSON.parse` reads its text. Throws on a value that is not one, or on one chart's
 *  scene cannot hold. */
export const chartFromSaved = (value: unknown): ChartFile => chartFromSnapshot(decodeSnapshot(value));

/** The chart a saved file holds. Throws on text that is not one, or on one chart's scene cannot hold. */
export const chartFromJson = (text: string): ChartFile => chartFromSnapshot(parseSnapshot(text));

/** The chart the last session left, or an empty one. */
export function loadChartSession(): ChartFile {
  return readStored(CHART_SCENE_KEY, chartFromSaved, () => emptyChart());
}

/** Where `useSessionPersistence` keeps the chart and its undo stack. A stack is restored only onto the chart it was
 *  saved beside, so one beside a chart that loads rebuilt, or that cannot be read, is dropped. */
export const CHART_SESSION = { sceneKey: CHART_SCENE_KEY, historyKey: CHART_HISTORY_KEY } as const;

const latestChartLoad = new WeakMap<ChartScene, symbol>();

/** Applies what `read` resolves to, unless a later load started or the chart was replaced meanwhile, by an undo or redo
 *  across a replacement included: then it answers undefined, and a failed `read` is ignored too. */
export async function loadLatestChart<T, R>(
  scene: ChartScene, read: () => Promise<T>, apply: (loaded: T) => R,
): Promise<R | undefined> {
  const selection = Symbol();
  latestChartLoad.set(scene, selection);
  const release = onChartReplaced(scene, () => {
    if (latestChartLoad.get(scene) === selection) latestChartLoad.delete(scene);
  });

  let loaded: T;
  try {
    loaded = await read();
  } catch (error) {
    if (latestChartLoad.get(scene) === selection) throw error;
    return undefined;
  } finally {
    release();
  }
  if (latestChartLoad.get(scene) !== selection) return undefined;
  return apply(loaded);
}

/** The undo labels of the commands that replace the whole chart. */
export type ChartReplaceLabel = 'New chart' | 'Open chart' | 'Import';

const REPLACE_LABELS: ReadonlySet<string> = new Set<ChartReplaceLabel>(['New chart', 'Open chart', 'Import']);

/** The history steps that apply an entry's ops, rather than only moving entries between stacks. */
const APPLYING_STEPS: ReadonlySet<HistoryStep['kind']> = new Set(['push', 'undo', 'redo', 'goto', 'discard']);

/** Calls `listener` each time `scene`'s whole chart is replaced: by New, Open, or Import, and by an undo, a redo, or a
 *  discard across one. Returns the unsubscribe. */
export function onChartReplaced(scene: ChartScene, listener: () => void): () => void {
  return scene.history.observe((step) => {
    if (APPLYING_STEPS.has(step.kind) && step.entries.some((e) => REPLACE_LABELS.has(e.label))) listener();
  });
}

/** Replaces everything in the chart, nodes, pages and document values, with `file`, as one undo entry. */
export function replaceChart(scene: ChartScene, file: ChartFile, label: ChartReplaceLabel): void {
  scene.batch(label, () => {
    scene.unlocked(() => {
      scene.removeMany([...scene.roots]);
      for (const spec of file.specs) scene.add(spec);
    });
    replaceDoc(scene, file.doc);
  });
}

/** Replaces everything in the chart, nodes, pages and document values, with the diagram document `drawn`, placed on
 *  its pages, or on one page of the chart page size where it has none. One undo entry. */
export function replaceChartWithDocument(scene: ChartScene, drawn: DocumentScene<ChartLayer>, label: ChartReplaceLabel): void {
  addDocumentScene(scene, drawn.pages.length > 0 ? drawn : { ...drawn, pages: [...CHART_PAGES.pages] }, label);
}
