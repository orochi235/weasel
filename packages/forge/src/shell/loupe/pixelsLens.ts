import { messageOf } from '../../messageOf';
import { watchDevicePixelRatio } from '@weasel-js/react';
import { LENS_REST_MS, type LensSourceHandle, type LensSourceRequest, lensFactor, lensMirror, mirrorTransform, unavailableText } from '@weasel-js/labkit/loupe';
import type { CapturePayload } from '../../vite/capture/payload';
import { orderedKey } from '../readyKey';
import { type CaptureShots, type Shot, sideOf, type Target } from './captureShots';
import type { ForgeComparison } from './conditions';
import { NOTHING_UNDER } from './liveSource';
import { createSizeWatcher, type TrialHit, trialAt } from './trialAt';

export type Request = LensSourceRequest<ForgeComparison>;
export type PayloadFor = (hit: TrialHit, dpr: number, c: ForgeComparison | null) => CapturePayload | { unavailable: string };

/** What every Pixels lens shares: how a trial is captured, and the captures taken. */
export interface PixelsShared {
  payloadFor: PayloadFor;
  shots: CaptureShots;
}

/** What a lens aims at: the payload it sends for the trial under its reticle, keyed by its content in its own key order,
 *  which a story can render in, or why none, with the trial there when it is one that cannot be captured. */
export type Aimed = ({ hit: TrialHit } & Target) | { hit: TrialHit | null; reason: string };

/** `doc` is the lens's own; without one, the request says. */
export function aim(payloadFor: PayloadFor, request: Request, doc: Document = request.doc ?? document): Aimed {
  const hit = trialAt(request.reticle, doc);
  if (!hit) return { hit: null, reason: NOTHING_UNDER };
  const payload = payloadFor(hit, request.dpr, request.conditions);
  if ('unavailable' in payload) return { hit, reason: unavailableText('pixels', payload.unavailable) };
  return { hit, payload, key: orderedKey(payload) };
}

/** Slot px a lens over `hit` draws each host px at, on each axis, so the page shows the lens at the request's factor. */
export const drawnAt = (hit: TrialHit, request: Request): { x: number; y: number } =>
  lensFactor(request.factor, hit.scale, request.slotScale);

/** The axes a lens over `hit` shows it mirrored on, so the page shows it the way round `hit` is. */
export const mirroredAt = (hit: TrialHit, request: Request): { x: boolean; y: boolean } => lensMirror(hit.scale, request.slotScale);

/** Draws `shot` into `canvas` about the hit point, each host px `drawnAt` slot px on each axis. */
function paint(canvas: HTMLCanvasElement, shot: Shot, hit: TrialHit, request: Request) {
  const sd = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  const width = Math.max(1, Math.round(request.size.width * sd));
  const height = Math.max(1, Math.round(request.size.height * sd));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.transform = mirrorTransform(mirroredAt(hit, request));
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  // Canvas px per PNG px: the PNG holds `dpr` of them per host px, and the lens shows a host px `drawn` slot px wide.
  const drawn = drawnAt(hit, request);
  const at = hit.local;
  const x = Math.round(width / 2 - at.x * drawn.x * sd);
  const y = Math.round(height / 2 - at.y * drawn.y * sd);
  const { dpr } = shot.payload;
  ctx.drawImage(shot.bitmap, x, y, (shot.bitmap.width * drawn.x * sd) / dpr, (shot.bitmap.height * drawn.y * sd) / dpr);
  canvas.toggleAttribute('data-shown', true);
}

function blank(canvas: HTMLCanvasElement) {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  canvas.toggleAttribute('data-shown', false);
}

/** An attached Pixels lens side, which its source tells to look again and to drop what it shows. */
export interface PixelsLens extends LensSourceHandle<ForgeComparison> {
  /** Looks again at what lies under the reticle and what the side holds; a capture already waited for or on its way
   *  stands. */
  measure(): void;
  revised(): void;
  /** The `sideOf` its request is now. */
  side(): string;
}

/**
 * Attaches one lens side: a canvas showing the side's last capture, cropped about the reticle, and asking for a new
 * one when what lies under the reticle changes — at once the first time, after labkit's `LENS_REST_MS` at rest after
 * that, or with no wait where the lens already has that capture on its way. The last image stays up until the new one
 * arrives, and a capture that started before a story edit is dropped.
 */
export function attachPixelsLens(
  slot: HTMLElement,
  first: Request,
  shared: PixelsShared,
  onDetach: () => void,
  /** Told of the side it left, once its new side has measured, so a shot both share is handed over first. */
  onLeave: (side: string) => void = () => {},
): PixelsLens {
  const doc = slot.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.className = 'fg-lens-pixels';
  const empty = doc.createElement('div');
  empty.className = 'fg-lens-empty';
  empty.hidden = true;
  slot.append(canvas, empty);
  let request = first;
  /** The capture it is waiting on; null once what it aims at is another. */
  let waiting: (Target & { side: string }) | null = null;
  /** The rest before its next capture, and what it is for. */
  let resting: { timer: ReturnType<typeof setTimeout>; side: string; key: string; revision: number; x: number; y: number } | null = null;
  let started = false;
  /** The target whose capture last failed, and why, said over the lens until an image or another target replaces it. */
  let failed: { side: string; key: string } | null = null;
  const say = (text: string | null) => {
    empty.hidden = text === null;
    empty.textContent = text ?? '';
  };
  const fail = (token: { side: string; key: string }, text: string) => {
    failed = { side: token.side, key: token.key };
    say(text);
  };
  const cancel = () => {
    clearTimeout(resting?.timer);
    resting = null;
  };
  const run = async (target: Target) => {
    const token = { side: sideOf(request), key: target.key, payload: target.payload };
    waiting = token;
    try {
      const got = await shared.shots.take(request, target);
      if (waiting !== token) return;
      waiting = null;
      if ('reason' in got) fail(token, got.reason);
      else measure();
    } catch (err) {
      if (waiting !== token) return;
      waiting = null;
      fail(token, `Capture failed: ${messageOf(err)}`);
    }
  };
  const schedule = (target: Target) => {
    if (!started || shared.shots.awaiting(request, target)) {
      cancel();
      started = true;
      void run(target);
      return;
    }
    const side = sideOf(request);
    const revision = shared.shots.revision();
    const { x, y } = request.reticle;
    const { key } = target;
    // Measures come from any trial's change, scroll or resize: only a new target or a moved reticle starts the rest over.
    if (resting?.side === side && resting.key === key && resting.revision === revision && resting.x === x && resting.y === y) return;
    cancel();
    const timer = setTimeout(() => {
      resting = null;
      void run(target);
    }, LENS_REST_MS);
    resting = { timer, side, key, revision, x, y };
  };
  const watchSize = createSizeWatcher(() => measure());
  const measure = () => {
    const aimed = aim(shared.payloadFor, request, doc);
    // A host too large to capture, or of no size, is watched for the resize that lets it be.
    watchSize(aimed.hit?.host ?? null);
    if ('reason' in aimed) {
      waiting = null;
      failed = null;
      cancel();
      blank(canvas);
      say(aimed.reason);
      return;
    }
    const shot = shared.shots.held(request, aimed);
    // Why the last capture of this target failed stays said until it has an image.
    if (shot || failed?.side !== sideOf(request) || failed.key !== aimed.key) {
      failed = null;
      say(null);
    }
    if (shot) {
      waiting = null;
      cancel();
      paint(canvas, shot, aimed.hit, request);
      return;
    }
    // The last image stays up, and nothing is said over it, until the new one arrives.
    if (waiting?.side === sideOf(request) && waiting.key === aimed.key) return;
    waiting = null;
    schedule(aimed);
  };
  measure();
  // A window moved to a display of another density keeps the lens's CSS size, so nothing else would repaint it.
  const unwatchDensity = watchDevicePixelRatio(() => measure(), doc.defaultView);
  const lens: PixelsLens = {
    measure,
    revised() {
      waiting = null;
      blank(canvas);
      measure();
    },
    side: () => sideOf(request),
    update(next) {
      const was = sideOf(request);
      request = next;
      measure();
      if (sideOf(next) !== was) onLeave(was);
    },
    detach() {
      waiting = null;
      unwatchDensity();
      watchSize(null);
      cancel();
      canvas.remove();
      empty.remove();
      onDetach();
    },
  };
  return lens;
}
