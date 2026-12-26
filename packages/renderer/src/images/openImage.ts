import type { ImageRasterSize } from './imageTypes';
import { decodeVector, isVectorImageSrc, loadImageBitmap, type ImageLoader, type LoadedImage } from './imageLoader';
import { createVectorRaster, firstVectorScale, vectorRasterSize, type VectorRaster } from './vectorRaster';

/** A source's first bitmap, and what the cache keeps beside it. */
export interface OpenedImage {
  bitmap: ImageBitmap;
  /** The size a raster source's loader said it declares, where that may not be the bitmap's. */
  natural?: ImageRasterSize;
  vector?: VectorRaster;
}

const loaded = (answer: ImageBitmap | LoadedImage): { bitmap: ImageBitmap; natural?: ImageRasterSize } =>
  ('bitmap' in answer ? answer : { bitmap: answer });

/** Load `src` for the first time through `from`, which a vector source then goes on rasterizing through. */
export async function openImage(from: ImageLoader, src: string): Promise<OpenedImage> {
  if (!isVectorImageSrc(src)) return loaded(await from(src));
  if (from !== loadImageBitmap) {
    const { bitmap, natural } = loaded(await from(src));
    // Async, so a loader that throws rather than rejects still settles the re-raster.
    const rasterize = async (size: ImageRasterSize) => loaded(await from(src, size)).bitmap;
    return { bitmap, vector: createVectorRaster(bitmap, rasterize, natural && { natural, asked: firstVectorScale(natural) }) };
  }
  const { natural, rasterize } = await decodeVector(src);
  const asked = firstVectorScale(natural);
  const bitmap = await rasterize(vectorRasterSize(natural, asked));
  return { bitmap, vector: createVectorRaster(bitmap, rasterize, { natural, asked }) };
}
