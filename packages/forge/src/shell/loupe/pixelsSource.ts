import { clampCaptureDpr } from '../../vite/capture/payload';
import './loupe.css';
import type { LensCapture, LensSource } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import { createCaptureClient } from './captureClient';
import { createCaptureShots } from './captureShots';
import type { ForgeComparison } from './conditions';
import { aim, attachPixelsLens, type PayloadFor, type PixelsLens, type PixelsShared } from './pixelsLens';

/** The Pixels source, plus a way for its host to have every attached lens look again at what lies under it. */
export interface PixelsSource extends Extract<LensSource<ForgeComparison>, { produces: 'pixels' }> {
  remeasure(): void;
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
  const shots = createCaptureShots(client, opts.revision, () => new Set([...lenses].map((l) => l.side())));
  const shared: PixelsShared = { payloadFor: opts.payloadFor, shots };
  const revised = () => {
    shots.clear();
    for (const lens of [...lenses]) lens.revised();
  };

  return {
    kind: 'pixels',
    produces: 'pixels',
    // A DPR comparison captures at its own DPR, as the payload does.
    label: ({ conditions, dpr }) => `Pixels ${clampCaptureDpr((conditions?.kind === 'custom' ? conditions.dpr : undefined) ?? dpr)}×`,
    status: client.status,
    // Also told whenever a capture may have gone stale, for a lens that captures without attaching, as Difference does.
    subscribe(listener) {
      const offs = [client.subscribe(listener), remeasured.subscribe(listener), opts.subscribeRevision(listener)];
      return () => {
        for (const off of offs) off();
      };
    },
    attach(slot, first) {
      client.poll();
      unrevise ??= opts.subscribeRevision(revised);
      const lens = attachPixelsLens(slot, first, shared, () => {
        lenses.delete(lens);
        const side = lens.side();
        if (![...lenses].some((l) => l.side() === side)) shots.drop(side);
        if (lenses.size > 0) return;
        unrevise?.();
        unrevise = null;
      });
      lenses.add(lens);
      return lens;
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      const aimed = aim(shared, request, document);
      if ('reason' in aimed) return { reason: aimed.reason };
      const shot = await shots.take(request, aimed);
      if ('reason' in shot) return { reason: shot.reason };
      const { bitmap } = shot;
      const { dpr } = shot.payload;
      // The screenshot rounds a fractional host box out to whole px, each still 1 / dpr of a host px.
      return { bitmap, dpr, box: { width: bitmap.width / dpr, height: bitmap.height / dpr }, at: aimed.hit.local };
    },
    remeasure() {
      for (const lens of [...lenses]) lens.measure();
      remeasured.emit();
    },
  };
}
