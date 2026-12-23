import { messageOf } from '../../messageOf';
import { watchDevicePixelRatio } from '@weasel-js/core';
import { LENS_REST_MS, type LensSourceHandle, type LensSourceRequest, unavailableText } from '@weasel-js/labkit/loupe';
import type { CapturePayload } from '../../vite/capture/payload';
import { orderedKey } from '../readyKey';
import type { ForgeComparison } from './conditions';
import { NOTHING_UNDER } from './liveSource';
import { createSizeWatcher, type TrialHit, trialAt } from './trialAt';

type Request = LensSourceRequest<ForgeComparison>;
export type PayloadFor = (hit: TrialHit, dpr: number, c: ForgeComparison | null) => CapturePayload | { unavailable: string };

/** One lens side's last image: what it was captured from, and at which revision. */
export interface Shot {
  key: string;
  revision: number;
  bitmap: ImageBitmap;
  payload: CapturePayload;
}

/** What every Pixels lens shares: where captures come from, and the last image of each lens side. */
export interface PixelsShared {
  take(payload: CapturePayload): Promise<ImageBitmap | null>;
  payloadFor: PayloadFor;
  revision(): number;
  /** By `sideOf`. Read only: every write goes through `keep`, which closes what it lets go of. */
  shots: Map<string, Shot>;
  /** Numbers a capture request for `side` as its newest, for `keep` to check when it finishes. */
  ask(side: string): number;
  /** Makes `shot` the side's last image, closing the one it replaces and any it evicts, if request `asked` is still
   *  the side's newest and nothing has let go of the side since. Otherwise leaves the side alone and returns false. */
  keep(side: string, shot: Shot, asked: number): boolean;
}

/** One lens side: its lens, its DPR, and whether it shows the comparison or the story as it is. */
export const sideOf = (r: Request): string => `${r.lensId}:${r.dpr}${r.conditions === null ? '' : ':compared'}`;

/** What a lens aims at: the payload it sends for the trial under its reticle, keyed by its content in its own key order,
 *  which a story can render in, or why none. */
export type Aimed = { hit: TrialHit; payload: CapturePayload; key: string } | { reason: string };

export function aim(shared: PixelsShared, request: Request, doc: Document): Aimed {
  const hit = trialAt(request.reticle, doc);
  if (!hit) return { reason: NOTHING_UNDER };
  const payload = shared.payloadFor(hit, request.dpr, request.conditions);
  if ('unavailable' in payload) return { reason: unavailableText('pixels', payload.unavailable) };
  return { hit, payload, key: orderedKey(payload) };
}

/** Whether `shot` is a capture of `key` taken since the last story edit. */
export const fresh = (shared: PixelsShared, shot: Shot | undefined, key: string): shot is Shot =>
  shot?.key === key && shot.revision === shared.revision();

/** Draws `shot` into `canvas`, `factor` times its CSS size about `at`, in host px, with every pixel kept square. */
function paint(canvas: HTMLCanvasElement, shot: Shot, at: TrialHit['local'], request: Request) {
  const sd = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  const width = Math.max(1, Math.round(request.size.width * sd));
  const height = Math.max(1, Math.round(request.size.height * sd));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  // Canvas px per PNG px: the PNG holds `dpr` of them per host px, and the lens shows a host px `factor` CSS px wide.
  const scale = (request.factor * sd) / shot.payload.dpr;
  const x = Math.round(width / 2 - at.x * request.factor * sd);
  const y = Math.round(height / 2 - at.y * request.factor * sd);
  ctx.drawImage(shot.bitmap, x, y, shot.bitmap.width * scale, shot.bitmap.height * scale);
  canvas.toggleAttribute('data-shown', true);
}

function blank(canvas: HTMLCanvasElement) {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  canvas.toggleAttribute('data-shown', false);
}

/** An attached Pixels lens side, which its source tells to look again and to drop what it shows. */
export interface PixelsLens extends LensSourceHandle<ForgeComparison> {
  measure(): void;
  revised(): void;
  /** The `sideOf` its request is now. */
  side(): string;
}

/**
 * Attaches one lens side: a canvas showing the side's last capture, cropped about the reticle, and asking for a new
 * one when what lies under the reticle changes — at once the first time, after labkit's `LENS_REST_MS` at rest after
 * that. The last image stays up until the new one arrives, and a capture that started before a story edit is dropped.
 */
export function attachPixelsLens(slot: HTMLElement, first: Request, shared: PixelsShared, onDetach: () => void): PixelsLens {
  const doc = slot.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.className = 'fg-lens-pixels';
  const empty = doc.createElement('div');
  empty.className = 'fg-lens-empty';
  empty.hidden = true;
  slot.append(canvas, empty);
  let request = first;
  let wanted: { key: string; payload: CapturePayload } | null = null;
  let pending: object | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  let gone = false;
  const say = (text: string | null) => {
    empty.hidden = text === null;
    empty.textContent = text ?? '';
  };
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const run = async () => {
    const target = wanted;
    if (!target) return;
    const token = {};
    pending = token;
    const at = shared.revision();
    const side = sideOf(request);
    const asked = shared.ask(side);
    const current = () => !gone && pending === token && wanted?.key === target.key && shared.revision() === at;
    try {
      const bitmap = await shared.take(target.payload);
      if (bitmap === null) return;
      // A capture nothing will show is let go of now rather than left to the collector.
      if (!current()) return bitmap.close();
      pending = null;
      // Kept or superseded by a newer request for the side, the lens looks again at what the side holds now.
      shared.keep(side, { key: target.key, revision: at, bitmap, payload: target.payload }, asked);
      measure();
    } catch (err) {
      if (current()) say(`Capture failed: ${messageOf(err)}`);
    } finally {
      if (pending === token) pending = null;
    }
  };
  const schedule = () => {
    cancel();
    if (!started) {
      started = true;
      void run();
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, LENS_REST_MS);
  };
  const watchSize = createSizeWatcher(() => measure());
  const measure = () => {
    const aimed = aim(shared, request, doc);
    watchSize('reason' in aimed ? null : aimed.hit.host);
    if ('reason' in aimed) {
      wanted = null;
      pending = null;
      cancel();
      blank(canvas);
      say(aimed.reason);
      return;
    }
    const { hit, payload, key } = aimed;
    const shot = shared.shots.get(sideOf(request));
    if (fresh(shared, shot, key)) {
      wanted = { key, payload };
      cancel();
      say(null);
      paint(canvas, shot, hit.local, request);
      return;
    }
    // The last image stays up, and nothing is said over it, until the new one arrives.
    say(null);
    if (wanted?.key === key && pending !== null) return;
    pending = null;
    wanted = { key, payload };
    schedule();
  };
  measure();
  // A window moved to a display of another density keeps the lens's CSS size, so nothing else would repaint it.
  const unwatchDensity = watchDevicePixelRatio(() => measure());
  return {
    measure,
    revised() {
      pending = null;
      wanted = null;
      blank(canvas);
      measure();
    },
    side: () => sideOf(request),
    update(next) {
      request = next;
      measure();
    },
    detach() {
      gone = true;
      unwatchDensity();
      watchSize(null);
      cancel();
      canvas.remove();
      empty.remove();
      onDetach();
    },
  };
}
