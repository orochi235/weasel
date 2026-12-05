/** The SVG flavor the Toolbar's copy writes. */
import { embedWeaselMetadataInSvg } from '@weasel-js/editing';
import { exportDocumentSvg } from '@weasel-js/svg';
import type { DrawScene } from './drawDocument';

/**
 * The selection `roots` exported, with the weasel payload `json` embedded in its `<metadata>`: Chromium's DOM
 * paste event exposes only text/plain, so this is what keeps a draw-to-draw paste whole. What the SVG cannot
 * carry as the canvas draws it goes to `onWarn`, as a saved file's does.
 */
export async function clipboardSvgOf(
  scene: DrawScene, roots: readonly string[], json: string, onWarn: (w: string) => void = () => {},
): Promise<string> {
  const text = await exportDocumentSvg(scene, { roots: [...roots], onDiagnostic: (d) => onWarn(d.message) });
  return embedWeaselMetadataInSvg(text, json);
}
