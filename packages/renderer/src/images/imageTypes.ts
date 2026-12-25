/** The shapes an image cache speaks in: an image node's `data`, a load's status, and a raster size. */
import type { Rect } from '@weasel-js/geom';

/** Public shape of an image node's `data`. `src` round-trips through
 *  serialization; the decoded bitmap is held in this cache, not on the node. */
export interface ImageNodeData {
  image: {
    src: string;
    /** An already decoded source drawn while the replacement is loading.
     *  A failed replacement shows the error placeholder. The previous
     *  source never starts a load. */
    previous?: string;
    opacity?: number;
    /** The part of the bitmap drawn into the pose rect, as fractions of the
     *  bitmap's width and height from its top-left. Omitted draws the whole
     *  bitmap. Fractions, so the data means the same thing before the bitmap
     *  has decoded and after `src` is swapped for another resolution. */
    source?: Rect;
    /** Mirror the drawn region within the pose rect. The rect does not move. */
    flipX?: boolean;
    flipY?: boolean;
  };
}

/** Where an image is in its load: never requested, in flight, decoded, or
 *  failed. Renderers paint a placeholder for anything but `'ready'`. */
export type ImageStatus = 'idle' | 'loading' | 'ready' | 'error';

/** A size in device pixels. */
export interface ImageRasterSize {
  width: number;
  height: number;
}
