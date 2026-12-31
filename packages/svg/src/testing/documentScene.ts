/** A paged scene with the path effects registered, and a document's save and reopen through the kit's own path. */
import {
  addOnPages, createPageRun, createScene, withPathEffectsRegistry, type AddNodeSpec, type Page, type RectPose,
  type Scene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { addSvgDrafts } from '../unpack/draftSpecs';
import { exportDocumentSvg, type ExportDocumentSvgOptions } from '../export/documentSvg';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { svgDocumentPages } from '../meta/sceneMetaPages';

export type DocLayer = 'main' | 'notes';
export type DocScene = Scene<Record<string, unknown>, DocLayer, RectPose>;
export type DocSpec = AddNodeSpec<Record<string, unknown>, DocLayer, RectPose>;

/** An empty scene with a content layer `main` and an annotation layer `notes`, which derives path effects. */
export function docScene(): DocScene {
  return createScene<Record<string, unknown>, DocLayer, RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
    registry: withPathEffectsRegistry(),
  });
}

/** A scene of `pages` holding `specs`, each root placed on the page under it. */
export function pagedScene(pages: readonly Page[], specs: readonly DocSpec[] = []): DocScene {
  const scene = docScene();
  scene.untracked(() => scene.batch('Load', () => {
    createPageRun(scene, pages);
    addOnPages(scene, specs);
  }));
  return scene;
}

/** `scene` saved as a whole document. */
export const saved = (scene: DocScene, opts: ExportDocumentSvgOptions = {}): Promise<string> => exportDocumentSvg(scene, opts);

/** `svg` opened into `into` (default a fresh scene of `svg`'s pages), each root on the page it was saved on. */
export function reopened(svg: string, into?: DocScene): DocScene {
  const parsed = parseSvg(svg, { keepHidden: true });
  const scene = into ?? docScene();
  scene.batch('Open', () => {
    const pages = into ? undefined : svgDocumentPages(parsed);
    if (pages) createPageRun(scene, pages);
    addSvgDrafts(scene, svgNodesToKitDrafts(parsed, () => scene.mintId()), { layer: 'main', pages: true });
  });
  return scene;
}

/** The content nodes of `scene`, page structure left out, in tree order. */
export function contentOf(scene: DocScene): ReturnType<DocScene['get']>[] {
  const out: ReturnType<DocScene['get']>[] = [];
  const visit = (id: NodeId): void => {
    const node = scene.get(id);
    if (node && node.page === undefined && node.pageRun === undefined) out.push(node);
    scene.childrenOf(id).forEach(visit);
  };
  scene.roots.forEach(visit);
  return out;
}

export const id = (s: string) => s as NodeId;
