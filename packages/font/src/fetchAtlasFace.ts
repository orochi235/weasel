import { parseBmFont } from './FontAtlas';
import type { FontEntry } from './registerFont';

/** Fetch a baked atlas's metrics and image and decode them into a face. Throws when the image is not the size the
 *  metrics describe: the two come from different bakes, and every glyph would sample the wrong texels. */
export async function fetchAtlasFace(metricsUrl: string, atlasUrl: string): Promise<FontEntry> {
  const [metricsRes, atlasRes] = await Promise.all([
    fetch(metricsUrl),
    fetch(atlasUrl),
  ]);

  if (!metricsRes.ok) {
    throw new Error(`HTTP ${metricsRes.status} fetching metrics from ${metricsUrl}`);
  }
  if (!atlasRes.ok) {
    throw new Error(`HTTP ${atlasRes.status} fetching atlas from ${atlasUrl}`);
  }

  const [rawJson, blob] = await Promise.all([
    metricsRes.json(),
    atlasRes.blob(),
  ]);

  const font = parseBmFont(rawJson);
  // A distance field, not a color: premultiplying would scale the field by alpha.
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
  const { scaleW, scaleH } = font.common;
  if (bitmap.width !== scaleW || bitmap.height !== scaleH) {
    const size = `${bitmap.width} × ${bitmap.height}`;
    bitmap.close();
    throw new Error(`${atlasUrl} is ${size}, but ${metricsUrl} describes a ${scaleW} × ${scaleH} atlas`);
  }
  return { font, bitmap };
}
