import { type LensSource, type LensSourceRequest, lensFactor, lensMirror, mirrorTransform } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import type { ConfigSchema } from '@weasel-js/labkit/config';
import type { StoryGlobals } from '../../protocol/messages';
import type { ForgeComparison, ResolveContext, ResolvedConditions } from './conditions';
import type { LiveLenses, LiveRequest } from './liveLenses';
import { createStoryWatcher } from './storyWatcher';
import { createSizeWatcher, trialAt } from './trialAt';

export const NOTHING_UNDER = 'Nothing under the reticle';

/** The Live source, plus a way for its host to have every attached lens look again at what lies under it. */
export interface LiveSource extends Extract<LensSource<ForgeComparison>, { produces: 'dom' }> {
  /** Re-reads the trial under each lens: for a scroll, a resize, or a trial closing, none of which moves a reticle. */
  remeasure(): void;
}

const sameContext = (a: ResolveContext, b: ResolveContext) =>
  a.declarations === b.declarations && a.modeGlobal === b.modeGlobal && a.prefersDark === b.prefersDark && a.labMode === b.labMode;

/** The id a lens cell asks under: a cell showing a comparison is a request of its own beside the lens's story. */
export const liveCellId = (lensId: string, compare: ForgeComparison | null): string =>
  compare === null ? lensId : `${lensId}~compared`;

/** Whether `b` would render the copy `a` does: a measure that finds nothing new posts nothing. */
function sameRequest(a: LiveRequest | null, b: LiveRequest): boolean {
  return (
    a !== null &&
    a.slot === b.slot &&
    a.hit.host === b.hit.host &&
    a.hit.trialId === b.hit.trialId &&
    a.hit.local.x === b.hit.local.x &&
    a.hit.local.y === b.hit.local.y &&
    a.hit.scale.x === b.hit.scale.x &&
    a.hit.scale.y === b.hit.scale.y &&
    a.hit.width === b.hit.width &&
    a.hit.height === b.hit.height &&
    a.factor.x === b.factor.x &&
    a.factor.y === b.factor.y &&
    a.size.width === b.size.width &&
    a.size.height === b.size.height &&
    a.args === b.args &&
    a.compare === b.compare &&
    sameContext(a.ctx, b.ctx)
  );
}

const now = (run: () => void) => run();

/**
 * A lens showing a second copy of the story under its reticle, rendered by that story's own trial into the lens.
 * `conditions` is read on every measure, for the trial under the reticle, so a comparison resolves against the lab as
 * it is then and takes only the args that trial's schema has a place for. `schedule` runs the
 * readers' notification: every change it gathers before running is one notification. The default runs it at once.
 */
export function createLiveSource(
  lenses: LiveLenses,
  resolve: (
    c: ForgeComparison | null,
    base: StoryGlobals,
    ctx: ResolveContext,
    schema?: ConfigSchema<unknown> | null,
  ) => ResolvedConditions,
  conditions: (trialId: string) => { base: StoryGlobals; ctx: ResolveContext; schema?: ConfigSchema<unknown> | null },
  schedule: (run: () => void) => void = now,
): LiveSource {
  const measures = createEmitter();
  const listeners = createEmitter();
  let due = false;
  const flush = () => {
    due = false;
    listeners.emit();
  };
  const notify = () => {
    if (due) return;
    due = true;
    schedule(flush);
  };
  return {
    kind: 'live',
    produces: 'dom',
    label: () => 'Live',
    status: () => true,
    // A reader hears of what it reads: the lens's copy, and with nothing compared, the main story under the reticle.
    subscribe: listeners.subscribe,
    attach(slot, first) {
      const doc = slot.ownerDocument;
      const target = doc.createElement('div');
      target.className = 'fg-lens-live';
      const empty = doc.createElement('div');
      empty.className = 'fg-lens-empty';
      empty.hidden = true;
      slot.append(target, empty);
      const watchCopy = createStoryWatcher(notify);
      watchCopy(target);
      const watchStory = createStoryWatcher(notify);
      const watchSize = createSizeWatcher(() => measure());
      let request: LensSourceRequest<ForgeComparison> = first;
      let posted: LiveRequest | null = null;
      const post = (next: LiveRequest | null) => {
        if (next === null ? posted === null : sameRequest(posted, next)) return;
        posted = next;
        lenses.set(liveCellId(request.lensId, request.conditions), next);
      };
      const measure = () => {
        const { lensId, reticle, conditions: compare } = request;
        const hit = trialAt(reticle, doc);
        watchStory(compare === null ? (hit?.host ?? null) : null);
        watchSize(hit?.host ?? null);
        empty.hidden = hit !== null;
        if (!hit) {
          post(null);
          empty.textContent = NOTHING_UNDER;
          return;
        }
        target.style.transform = mirrorTransform(lensMirror(hit.scale, request.slotScale));
        const { base, ctx, schema } = conditions(hit.trialId);
        const resolved = resolve(compare, base, ctx, schema);
        post({
          lensId: liveCellId(lensId, compare),
          slot: target,
          hit,
          factor: lensFactor(request.factor, hit.scale, request.slotScale),
          size: request.size,
          compare,
          ctx,
          args: resolved.args,
        });
      };
      const unmeasure = measures.subscribe(measure);
      measure();
      return {
        update(next) {
          const was = liveCellId(request.lensId, request.conditions);
          request = next;
          if (posted !== null && liveCellId(next.lensId, next.conditions) !== was) {
            lenses.set(was, null);
            posted = null;
          }
          measure();
        },
        detach() {
          watchCopy(null);
          watchStory(null);
          watchSize(null);
          unmeasure();
          lenses.set(liveCellId(request.lensId, request.conditions), null);
          target.remove();
          empty.remove();
        },
      };
    },
    remeasure() {
      measures.emit();
    },
  };
}
