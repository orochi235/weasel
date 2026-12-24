import { createPart } from '@weasel-js/registry';
import { showsOther } from '../cache/GLTextureCache';
import type { ImageTexSource } from '../cache/uploadPremultiplied';
import { closed } from '../draw/closedBitmap';

const refTo = createPart((source: object) => new WeakRef(source));

/** The image sources a surface was drawn from, held weakly: a runtime bitmap is its maker's to keep alive. */
export class RetainedSources {
  private readonly bitmaps = new Set<WeakRef<object>>();
  private readonly registered = new Map<string, { ref: WeakRef<object>; shown: string | undefined }>();

  /** Add a bitmap drawn as itself. */
  addBitmap(bitmap: ImageBitmap): void {
    this.bitmaps.add(refTo(bitmap));
  }

  /** Add the source registered under the texture `id`, whose `shown` pixels were uploaded (`GLTextureCache.shownUnder`). */
  addRegistered(id: string, source: ImageTexSource, shown: string | undefined): void {
    this.registered.set(id, { ref: refTo(source), shown });
  }

  /** Whether drawing them now would leave other pixels: a bitmap closed or collected draws nothing, and an image
   *  element may have loaded another picture. The texture registry reports a registered source's going. */
  stale(): boolean {
    for (const ref of this.bitmaps) {
      const bitmap = ref.deref() as ImageBitmap | undefined;
      if (bitmap === undefined || closed(bitmap)) return true;
    }
    for (const { ref, shown } of this.registered.values()) {
      const source = ref.deref() as ImageTexSource | undefined;
      if (source !== undefined && showsOther(source, shown)) return true;
    }
    return false;
  }

  /** Call `visit` with each source still alive. */
  forEach(visit: (source: object) => void): void {
    const visitLive = (ref: WeakRef<object>) => {
      const source = ref.deref();
      if (source !== undefined) visit(source);
    };
    this.bitmaps.forEach(visitLive);
    for (const { ref } of this.registered.values()) visitLive(ref);
  }
}
