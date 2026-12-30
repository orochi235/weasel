import { createPart } from '@weasel-js/registry';
import { largerOf, UNSIZED, type DrawnSize } from '../cache/GLImageCache';
import { showsOther } from '../cache/GLTextureCache';
import type { ImageTexSource } from '../cache/uploadPremultiplied';
import { closed } from '../draw/closedBitmap';
import { noteTextureDrawnAt } from '../textures/registerTexture';

const refTo = createPart((source: object) => new WeakRef(source));

/** The image sources a surface was drawn from, held weakly: a runtime bitmap is its maker's to keep alive. */
export class RetainedSources {
  /** Each bitmap, by the largest it was drawn. */
  private readonly bitmaps = new Map<WeakRef<object>, DrawnSize>();
  private readonly registered = new Map<string, { ref: WeakRef<object>; shown: string | undefined; displayed?: WeakRef<object>; size: DrawnSize }>();

  private patternSizes?: Map<string, DrawnSize>;

  addPatternSize(id: string, size: DrawnSize): void {
    const sizes = this.patternSizes ??= new Map();
    const previous = sizes.get(id);
    sizes.set(id, previous ? largerOf(previous, size) : size);
  }

  requestPatternSizes(): void {
    if (!this.patternSizes) return;
    for (const [id, size] of this.patternSizes) noteTextureDrawnAt(id, size);
  }

  /** Add a bitmap drawn as itself, at `size`, or at one the draw cannot say. */
  addBitmap(bitmap: ImageBitmap, size: DrawnSize = UNSIZED): void {
    const ref = refTo(bitmap);
    const last = this.bitmaps.get(ref);
    this.bitmaps.set(ref, last ? largerOf(last, size) : size);
  }

  /** Add the source registered under the texture `id`, whose `shown` pixels were uploaded (`GLTextureCache.shownUnder`). */
  addRegistered(
    id: string, source: ImageTexSource, shown: string | undefined, displayed?: ImageTexSource, size: DrawnSize = UNSIZED,
  ): void {
    const ref = displayed && refTo(displayed);
    const last = this.registered.get(id);
    this.registered.set(id, {
      ref: refTo(source), shown, displayed: ref,
      size: last && last.displayed === ref ? largerOf(last.size, size) : size,
    });
  }

  /** Whether drawing them now would leave other pixels: a bitmap closed or collected draws nothing, and an image
   *  element may have loaded another picture. The texture registry reports a registered source's going. */
  stale(shownUnder?: (id: string) => string | undefined): boolean {
    for (const ref of this.bitmaps.keys()) {
      const bitmap = ref.deref() as ImageBitmap | undefined;
      if (bitmap === undefined || closed(bitmap)) return true;
    }
    for (const [id, { ref, shown }] of this.registered) {
      const source = ref.deref() as ImageTexSource | undefined;
      if (source !== undefined && 'naturalWidth' in source
        && (showsOther(source, shown) || (shownUnder && shownUnder(id) !== shown))) return true;
    }
    return false;
  }

  /** Call `visit` with each source still alive and the largest it was drawn. */
  forEach(visit: (source: object, size: DrawnSize) => void): void {
    const visitLive = (ref: WeakRef<object>, size: DrawnSize) => {
      const source = ref.deref();
      if (source !== undefined) visit(source, size);
    };
    for (const [ref, size] of this.bitmaps) visitLive(ref, size);
    for (const { displayed, size } of this.registered.values()) if (displayed) visitLive(displayed, size);
  }
}
