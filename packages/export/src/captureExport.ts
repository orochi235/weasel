/**
 * The one boundary every export reads the document at: what it draws comes
 * from a single revision, with what that revision needs loaded.
 */
import { documentOf, type RenderDiagnostic, type RenderDiagnosticSink } from '@weasel-js/core';
import type { ExportRegion, ExportRegionSource, ExportRegions, ExportScene } from './exportTypes';

/** How many times an export reads the document before giving up on it holding still. */
export const EXPORT_CAPTURE_ATTEMPTS = 3;

/** An export gave up: the document changed while each of its attempts loaded what it draws. */
export class ExportRevisionError extends Error {
  constructor(readonly attempts: number) {
    super(`export: the document changed while the export loaded what it draws, ${attempts} times running; nothing was written`);
  }
}

/** The two halves of an export's read of the document, as {@link captureExport} runs them. Each
 *  reports what the export will draw without to `report`. */
export interface ExportCaptureSteps<T> {
  /** Load what drawing `regions` of `doc` needs: fonts, paint kinds, pictures. */
  warm(doc: ExportScene, regions: readonly ExportRegion[], report: RenderDiagnosticSink): Promise<void>;
  /** Read everything the file is written from, synchronously, into values the document cannot change. A promise is
   *  refused, by its type and by a `TypeError` at run time: what it read after the revision check could belong to
   *  another revision. */
  read(doc: ExportScene, regions: readonly ExportRegion[], report: RenderDiagnosticSink): T & (Extract<T, PromiseLike<unknown>> extends never ? unknown : never);
}

const isThenable = (value: unknown): boolean =>
  value != null && (typeof value === 'object' || typeof value === 'function') && typeof (value as Partial<PromiseLike<unknown>>).then === 'function';

/** One region source as the {@link ExportRegions} {@link captureExport} takes. */
export const regionsOfOne = (region: ExportRegionSource): ExportRegions =>
  typeof region === 'function' ? (doc) => [region(doc)] : [region];

/** `regions` as of `doc`: each a copy of its declared fields, so a caller's later edit to one reaches no export in
 *  flight, and a rect whose fields are accessors, a `DOMRect`, keeps them. */
export function exportRegionsOf(regions: ExportRegions, doc: ExportScene): readonly ExportRegion[] {
  const list = typeof regions === 'function' ? regions(doc) : regions;
  return Object.freeze(list.map(copyRegion));
}

function copyRegion(r: ExportRegion): ExportRegion {
  const { x, y, width, height, name } = r;
  return Object.freeze(name === undefined ? { x, y, width, height } : { x, y, width, height, name });
}

/**
 * Read `regions` of `scene`'s document through `steps`, from one content
 * revision (`getContentVersion`): warm, then, if no content changed while it
 * loaded, read at once, in the same task. Fixed regions are copied when it is
 * called. A change restarts it, with the
 * regions read again when they are a function of the document, so the bounds
 * and the content come from the same revision. After
 * {@link EXPORT_CAPTURE_ATTEMPTS} attempts it rejects with
 * {@link ExportRevisionError}. A warm that fails restarts it the same way when
 * the document changed while it loaded, and otherwise rejects with its error.
 * A `read` that answers a promise rejects with a `TypeError`, and nothing is
 * reported.
 *
 * What a gesture or an open edit shows is never read, and a change of
 * selection restarts nothing. The painters, paint kinds and fonts registered
 * when `read` runs are the ones it draws with. What the steps report reaches
 * `report` only from the attempt that is read, once it has been.
 */
export async function captureExport<T>(
  scene: ExportScene, regions: ExportRegions, steps: ExportCaptureSteps<T>, report: RenderDiagnosticSink = () => {},
): Promise<T> {
  const doc = documentOf(scene);
  const source = typeof regions === 'function' ? regions : exportRegionsOf(regions, doc);
  for (let attempt = 1; ; attempt++) {
    const revision = scene.getContentVersion();
    const heard: RenderDiagnostic[] = [];
    const hear = (d: RenderDiagnostic) => { heard.push(d); };
    const list = exportRegionsOf(source, doc);
    try {
      await steps.warm(doc, list, hear);
    } catch (err) {
      // A load that failed for a revision since replaced says nothing about the one now drawn.
      if (scene.getContentVersion() === revision) throw err;
      if (attempt >= EXPORT_CAPTURE_ATTEMPTS) throw new ExportRevisionError(attempt);
      continue;
    }
    if (scene.getContentVersion() === revision) {
      const read: unknown = steps.read(doc, list, hear);
      if (isThenable(read)) {
        // Its own failure is not this export's to report: the TypeError is.
        Promise.resolve(read).catch(() => {});
        throw new TypeError('captureExport: `read` answered a promise; it must read the document synchronously');
      }
      heard.forEach(report);
      return read as T;
    }
    if (attempt >= EXPORT_CAPTURE_ATTEMPTS) throw new ExportRevisionError(attempt);
  }
}
