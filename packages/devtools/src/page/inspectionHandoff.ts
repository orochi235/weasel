/** The one place a canvas root hears its inspection published, replaced or withdrawn, which may happen after the
 *  canvas attaches and any number of times after. */
import type { CanvasInspection, ContributionDepReader } from '@weasel-js/core';

export interface InspectionHandoff {
  /** The inspection bound now. */
  current(): CanvasInspection | undefined;
  /** Hand off to the published inspection if it is another: a dep reader that cannot subscribe tells no one. */
  sync(): void;
  /**
   * Run `bind` on the bound inspection, and again on each that replaces it, until the returned stop; `bind` returns
   * its own teardown, which runs on the inspection it bound. `onReplace` runs after each handoff, to none included,
   * once every attachment is bound to the new inspection.
   */
  attach(bind: (inspection: CanvasInspection) => () => void, onReplace?: () => void): () => void;
  /** Tear down every attachment and stop hearing the deps. */
  stop(): void;
}

interface Attachment {
  bind(inspection: CanvasInspection): () => void;
  onReplace: (() => void) | undefined;
  off: (() => void) | null;
}

export function createInspectionHandoff(deps: ContributionDepReader): InspectionHandoff {
  let bound = deps.get('inspection');
  const attachments = new Set<Attachment>();
  const sync = (): void => {
    const next = deps.get('inspection');
    if (next === bound) return;
    const all = [...attachments];
    for (const a of all) {
      a.off?.();
      a.off = null;
    }
    bound = next;
    for (const a of all) if (attachments.has(a)) a.off = next ? a.bind(next) : null;
    for (const a of all) if (attachments.has(a)) a.onReplace?.();
  };
  const offDeps = deps.subscribe?.(sync);
  return {
    current: () => bound,
    sync,
    attach(bind, onReplace) {
      const a: Attachment = { bind, onReplace, off: null };
      attachments.add(a);
      a.off = bound ? bind(bound) : null;
      return () => {
        if (!attachments.delete(a)) return;
        a.off?.();
        a.off = null;
      };
    },
    stop() {
      offDeps?.();
      for (const a of attachments) a.off?.();
      attachments.clear();
    },
  };
}
