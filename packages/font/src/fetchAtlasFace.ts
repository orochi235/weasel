import { parseBmFont } from './FontAtlas';
import type { FontEntry } from './registerFont';

/** Fetch a baked atlas's metrics and image and decode them into a face. Throws when the image is not the size the
 *  metrics describe: the two come from different bakes, and every glyph would sample the wrong texels. */
export async function fetchAtlasFace(metricsUrl: string, atlasUrl: string): Promise<FontEntry> {
  const [rawJson, blob] = await Promise.all([
    fetchResponse(metricsUrl, 'metrics').then((response) => response.json()),
    fetchResponse(atlasUrl, 'atlas').then((response) => response.blob()),
  ]);

  const font = parseBmFont(rawJson);
  // Distance fields store numeric values in the channels, so preserve them as decoded.
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const { scaleW, scaleH } = font.common;
  if (bitmap.width !== scaleW || bitmap.height !== scaleH) {
    const size = `${bitmap.width} × ${bitmap.height}`;
    bitmap.close();
    throw new Error(`${atlasUrl} is ${size}, but ${metricsUrl} describes a ${scaleW} × ${scaleH} atlas`);
  }
  return { font, bitmap };
}

async function fetchResponse(url: string, kind: 'metrics' | 'atlas'): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${kind} from ${url}`);
  return response;
}
