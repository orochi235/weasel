import { messageOf } from '../../messageOf';
import { watchDevicePixelRatio } from '@weasel-js/core';
import { LENS_REST_MS, type LensSourceHandle, type LensSourceRequest, unavailableText } from '@weasel-js/labkit/loupe';
import { stableStringify } from '../../protocol/messages';
import type { CapturePayload } from '../../vite/capture/payload';
import type { ForgeComparison } from './conditions';
import { NOTHING_UNDER } from './liveSource';
import type { PixelsSides, Shot, Wanted } from './pixelsSides';
import { createSizeWatcher, type TrialHit, trialAt } from './trialAt';

type Request = LensSourceRequest<ForgeComparison>;
export type PayloadFor = (hit: TrialHit, dpr: number, c: ForgeComparison | null) => CapturePayload | { unavailable: string };

/** What every Pixels lens shares: what to capture, and the images and captures of each lens side. */
export interface PixelsShared {
  payloadFor: PayloadFor;
  sides: Pick<PixelsSides, 'held' | 'take' | 'detach'>;
}

/** One lens side: its lens, its DPR, and whether it shows the comparison or the story as it is. */
export const sideOf = (r: Request): string => `${r.lensId}:${r.dpr}${r.conditions === null ? '' : ':compared'}`;

/** What a lens aims at: the payload it sends for the trial under its reticle, keyed by its content, or why none. */
export type Aimed = { hit: TrialHit; payload: CapturePayload; key: string } | { reason: string };

export function aim(payloadFor: PayloadFor, request: Request, doc: Document): Aimed {
  const hit = trialAt(request.reticle, doc);
  if (!hit) return { reason: NOTHING_UNDER };
  const payload = payloadFor(hit, request.dpr, request.conditions);
  if ('unavailable' in payload) return { reason: unavailableText('pixels', payload.unavailable) };
  return { hit, payload, key: stableStringify(payload) };
}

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
 * that. The last image stays up until the new one arrives, and a capture that started before a story edit is dropped.
 */
export function attachPixelsLens(slot: HTMLElement, first: Request, { payloadFor, sides }: PixelsShared): PixelsLens {
  const doc = slot.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.className = 'fg-lens-pixels';
  const empty = doc.createElement('div');
  empty.className = 'fg-lens-empty';
  empty.hidden = true;
  slot.append(canvas, empty);
  let request = first;
  let wanted: Wanted | null = null;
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
    try {
      // A capture the side keeps is painted by the `measure` it calls, which ends this wait.
      const got = await sides.take(sideOf(request), target);
      if (pending !== token) return;
      pending = null;
      // One a newer request superseded is asked for again; a refused one would only be refused again.
      if (!gone && !('reason' in got)) measure();
    } catch (err) {
      if (pending !== token) return;
      pending = null;
      if (!gone) say(`Capture failed: ${messageOf(err)}`);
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
  const look = (moved: boolean) => {
    const aimed = aim(payloadFor, request, doc);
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
    const shot = sides.held(sideOf(request), key);
    if (shot) {
      wanted = { key, payload };
      pending = null;
      cancel();
      say(null);
      paint(canvas, shot, hit.local, request);
      return;
    }
    // The last image stays up, and nothing is said over it, until the new one arrives.
    say(null);
    if (wanted?.key === key && (pending !== null || (timer !== undefined && !moved))) return;
    pending = null;
    wanted = { key, payload };
    schedule();
  };
  const measure = () => look(false);
  measure();
  // A window moved to a display of another density keeps the lens's CSS size, so nothing else would repaint it.
  const unwatchDensity = watchDevicePixelRatio(() => measure());
  const lens: PixelsLens = {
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
      look(true);
    },
    detach() {
      gone = true;
      unwatchDensity();
      watchSize(null);
      cancel();
      canvas.remove();
      empty.remove();
      sides.detach(lens);
    },
  };
  return lens;
}
