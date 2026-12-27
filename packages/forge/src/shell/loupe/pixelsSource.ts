import { clampCaptureDpr } from '../../vite/capture/payload';
import './loupe.css';
import type { LensCapture, LensSource } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import { createAimWatch } from './aimWatch';
import { createCaptureClient } from './captureClient';
import { createCaptureShots } from './captureShots';
import type { ForgeComparison } from './conditions';
import { aim, attachPixelsLens, drawnAt, mirroredAt, type PayloadFor, type PixelsLens, type PixelsShared } from './pixelsLens';

/** The Pixels source, plus a way for its host to have every attached lens look again at what lies under it. */
export interface PixelsSource extends Extract<LensSource<ForgeComparison>, { produces: 'pixels' }> {
  remeasure(): void;
  /** Lets go of every capture it holds and stops hearing of story edits, for a host done with it. One used again, as
   *  React's strict mode does, starts over. */
  dispose(): void;
}

export interface PixelsSourceOptions {
  /** The dev server's base, under which its capture endpoint answers. */
  base: string;
  payloadFor: PayloadFor;
  fetch?: typeof fetch;
  /** The story edits so far; a capture taken at an older count is never shown. */
  revision: () => number;
  subscribeRevision: (fn: () => void) => () => void;
}

/**
 * A lens showing a real capture of the story under its reticle, taken by the dev server in headless Chromium at the
 * lens side's DPR and enlarged nearest-neighbor. Each lens side keeps its last image until a newer one arrives; an
 * edit to any story drops every one of them.
 */
export function createPixelsSource(opts: PixelsSourceOptions): PixelsSource {
  const client = createCaptureClient(opts.base, opts.fetch ?? ((input, init) => globalThis.fetch(input, init)));
  const lenses = new Set<PixelsLens>();
  let unrevise: (() => void) | null = null;
  const remeasured = createEmitter<[]>();
  const revised = () => {
    shots.clear();
    for (const lens of [...lenses]) lens.revised();
  };
  /** Hears of story edits only while there is something an edit makes stale: a lens, a shot, or a capture out. */
  const follow = () => {
    if (lenses.size > 0 || !shots.idle()) {
      unrevise ??= opts.subscribeRevision(revised);
      return;
    }
    unrevise?.();
    unrevise = null;
  };
  const attached = () => new Set([...lenses].map((l) => l.side()));
  const aims = createAimWatch(opts.payloadFor, attached, () => remeasured.emit());
  let listening = 0;
  const shots = createCaptureShots(client, opts.revision, attached, {
    // A capture taken for a side, by its lens or by a capture-only request, is painted by every lens showing the side.
    kept(side) {
      for (const lens of [...lenses]) if (lens.side() === side) lens.measure();
    },
    changed: () => follow(),
  });
  const shared: PixelsShared = { payloadFor: opts.payloadFor, shots };

  return {
    kind: 'pixels',
    produces: 'pixels',
    // A DPR comparison captures at its own DPR, as the payload does.
    label: ({ conditions, dpr }) => `Pixels ${clampCaptureDpr((conditions?.kind === 'custom' ? conditions.dpr : undefined) ?? dpr)}×`,
    status: client.status,
    // Also told whenever a capture may have gone stale, for a lens that captures without attaching, as Difference does.
    subscribe(listener) {
      const offs = [client.subscribe(listener), remeasured.subscribe(listener), opts.subscribeRevision(listener)];
      listening += 1;
      return () => {
        if (offs.length === 0) return;
        for (const off of offs.splice(0)) off();
        listening -= 1;
        if (listening === 0) aims.clear();
      };
    },
    attach(slot, first) {
      client.poll();
      // A side no attached lens shows any longer keeps nothing: on a detach, and on a lens moving to another side.
      const release = (side: string) => {
        if (!attached().has(side)) {
          shots.drop(side);
          aims.drop(side);
        }
        follow();
      };
      const lens = attachPixelsLens(
        slot,
        first,
        shared,
        () => {
          lenses.delete(lens);
          release(lens.side());
        },
        release,
      );
      lenses.add(lens);
      follow();
      return lens;
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      const aimed = aim(opts.payloadFor, request);
      if (listening > 0) aims.note(request, aimed);
      if ('reason' in aimed) return { reason: aimed.reason };
      const shot = await shots.take(request, aimed, 'capture');
      if ('reason' in shot) return { reason: shot.reason };
      const { bitmap } = shot;
      const { dpr } = shot.payload;
      // The screenshot rounds a fractional host box out to whole px, each still 1 / dpr of a host px.
      return {
        bitmap,
        dpr,
        box: { width: bitmap.width / dpr, height: bitmap.height / dpr },
        at: aimed.hit.local,
        drawn: drawnAt(aimed.hit, request),
        mirrored: mirroredAt(aimed.hit, request),
      };
    },
    remeasure() {
      for (const lens of [...lenses]) lens.measure();
      remeasured.emit();
    },
    dispose() {
      shots.dispose();
      aims.clear();
    },
  };
}
