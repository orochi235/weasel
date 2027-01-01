/**
 * @weasel-js/renderer/internal — reads of the image cache that `@weasel-js/core`'s image painter and
 * render worker make. Not public API: it changes without notice.
 *
 * @packageDocumentation
 */
export { copyVectorRaster, imageNaturalSize, readImageForTransfer, standInImageBitmap } from './images/imageCache';
export { commandBox } from './paintedBounds';
export { withoutImageReads } from './cache/GLImageCache';
export { clampedRasterPlan, normalizeSampledQuad, type ClampedRasterPlan } from './images/clampedPieces';
