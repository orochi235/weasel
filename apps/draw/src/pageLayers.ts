import { buildSceneViewCommands, defaultDrawOne, type PlacedPage, type RenderLayer } from '@weasel-js/core';
import { usePaperLayer } from '@weasel-js/editor';
import type { NodeScope } from '@weasel-js/modes';
import { useMemo } from 'react';
import type { DrawScene } from './drawDocument';
import { scopedAlphaFor } from './modality/enteredGroup';

/** The dims the canvas draws the scene under: the open mode's and the entered group's. */
export interface LoupeScopes {
  scoping: NodeScope;
  group: NodeScope;
}

/** What the loupe magnifies and the eyedropper samples: the pages and the scene on top of them, dimmed as the
 *  canvas dims it. The scene half projects inside `buildSceneViewCommands`, which is what `space: 'screen'` says
 *  about it. A node being text-edited is drawn here: the canvas leaves it out only because the editor draws it. */
export function useLoupeSource(
  scene: DrawScene,
  pages: readonly PlacedPage[],
  backgroundColor: string,
  scopes: LoupeScopes,
): RenderLayer<unknown>[] {
  const paperLayer = usePaperLayer(pages, backgroundColor);
  const { scoping, group } = scopes;
  return useMemo<RenderLayer<unknown>[]>(() => {
    const alphaFor = scopedAlphaFor(scoping, group);
    return [
      paperLayer,
      {
        id: 'loupe-scene',
        label: 'Loupe scene',
        space: 'screen',
        draw: (_data, v) => buildSceneViewCommands(scene, v, defaultDrawOne, undefined, alphaFor),
        subscribe: (fn) => {
          const offScoping = scoping.subscribe(fn);
          const offGroup = group.subscribe(fn);
          return () => { offScoping(); offGroup(); };
        },
      },
    ];
  }, [paperLayer, scene, scoping, group]);
}
