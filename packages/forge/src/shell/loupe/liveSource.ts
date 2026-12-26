import { type LensSource, type LensSourceRequest, lensFactor } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import type { ConfigSchema } from '@weasel-js/labkit/config';
import type { StoryGlobals } from '../../protocol/messages';
import type { ForgeComparison, ResolveContext, ResolvedConditions } from './conditions';
import type { LiveLenses, LiveRequest } from './liveLenses';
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

/**
 * What changes a story's look without moving its DOM: a hover or focus, a control's value (`:checked`, `:invalid`, a
 * form reset), a press (`:active`), an animation or transition starting, repeating or ending, and a `<details>` or
 * popover toggling. Heard in the capture phase, so an event that does not bubble, or that the story stops, still counts.
 */
const LOOK_EVENTS = [
  'pointerover',
  'pointerout',
  'focusin',
  'focusout',
  'input',
  'change',
  'reset',
  'pointerdown',
  'keydown',
  'animationstart',
  'animationiteration',
  'animationend',
  'animationcancel',
  'transitionend',
  'transitioncancel',
  'toggle',
] as const;

/** What ends a press. A press can end outside the element it began on, so these are heard on the whole document. */
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'keyup'] as const;

/** Whether an event begins a press, whose release is then heard wherever it lands. */
const isPress = (type: string) => type === 'pointerdown' || type === 'keydown';

/**
 * The records in `records` that leave something changed. A readout's hit test marks what it reads and lifts an inline
 * `pointer-events` for its length, putting each attribute back before the batch is delivered: an attribute whose value
 * at the end of the batch is the one before its first record changed nothing, and notified of it, the readout would
 * read and probe again.
 */
function lasting(records: readonly MutationRecord[]): MutationRecord[] {
  const first = new Map<Node, Map<string, MutationRecord>>();
  for (const r of records) {
    if (r.type !== 'attributes' || r.attributeName === null) continue;
    const byName = first.get(r.target) ?? new Map<string, MutationRecord>();
    first.set(r.target, byName);
    const name = `${r.attributeNamespace ?? ''} ${r.attributeName}`;
    if (!byName.has(name)) byName.set(name, r);
  }
  const unchanged = (r: MutationRecord) => {
    const at = first.get(r.target)?.get(`${r.attributeNamespace ?? ''} ${r.attributeName}`);
    if (!at) return false;
    const el = r.target as Element;
    const now = r.attributeNamespace ? el.getAttributeNS(r.attributeNamespace, r.attributeName!) : el.getAttribute(r.attributeName!);
    return now === at.oldValue;
  };
  return records.filter((r) => r.type !== 'attributes' || !unchanged(r));
}

/** Every open shadow root in `el`'s tree, and in theirs: a MutationObserver does not cross into one, nor does an event that is not composed. */
function openRootsIn(el: Element): ShadowRoot[] {
  const out: ShadowRoot[] = [];
  const visit = (tree: Element | ShadowRoot) => {
    const all = tree.querySelectorAll('*');
    for (const at of tree.nodeType === Node.ELEMENT_NODE ? [tree as Element, ...all] : all) {
      if (!at.shadowRoot) continue;
      out.push(at.shadowRoot);
      visit(at.shadowRoot);
    }
  };
  visit(el);
  return out;
}

const OBSERVED: MutationObserverInit = { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true };

/** Calls `notify` whenever the element it is pointed at, or an open shadow root inside it, changes; pointing it at null stops it. */
function createWatcher(notify: () => void): (el: HTMLElement | null) => void {
  let watched: HTMLElement | null = null;
  // The open roots inside `watched` heard so far: each is observed and listened to as `watched` is.
  let roots: ShadowRoot[] = [];
  // Whether a press began inside the watched element and has not yet been released.
  let pressed = false;
  const onLook = (e: Event) => {
    if (isPress(e.type)) pressed = true;
    notify();
  };
  const onRelease = () => {
    if (!pressed) return;
    pressed = false;
    notify();
  };
  const listen = (tree: Node, on: boolean) => {
    for (const type of LOOK_EVENTS) {
      if (on) tree.addEventListener(type, onLook, true);
      else tree.removeEventListener(type, onLook, true);
    }
  };
  /** Observes the open roots inside `watched` it had not heard of: one attached since is found by the change that added its host. */
  const reachRoots = () => {
    if (!watched) return;
    for (const root of openRootsIn(watched)) {
      if (roots.includes(root)) continue;
      roots.push(root);
      observer?.observe(root, OBSERVED);
      listen(root, true);
    }
  };
  const observer =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver((records) => {
          const changed = lasting(records);
          if (changed.length === 0) return;
          if (changed.some((r) => r.type === 'childList')) reachRoots();
          notify();
        });
  return (el) => {
    if (el === watched) return;
    observer?.disconnect();
    if (watched) {
      listen(watched, false);
      for (const root of roots) listen(root, false);
      for (const type of RELEASE_EVENTS) watched.ownerDocument.removeEventListener(type, onRelease, true);
    }
    watched = el;
    roots = [];
    pressed = false;
    if (!el) return;
    observer?.observe(el, OBSERVED);
    listen(el, true);
    reachRoots();
    for (const type of RELEASE_EVENTS) el.ownerDocument.addEventListener(type, onRelease, true);
  };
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
      const watchCopy = createWatcher(notify);
      watchCopy(target);
      const watchStory = createWatcher(notify);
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
