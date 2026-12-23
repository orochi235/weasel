import { clampCaptureDpr } from '../../vite/capture/payload';
import './loupe.css';
import { type LensCapture, type LensSource, unavailableText } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import { createCaptureClient } from './captureClient';
import type { ForgeComparison } from './conditions';
import { aim, attachPixelsLens, type PayloadFor, sideOf } from './pixelsLens';
import { createPixelsSides } from './pixelsSides';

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
  const sides = createPixelsSides({
    take: client.take,
    refusal() {
      const status = client.status();
      return unavailableText('pixels', status === true ? 'the capture was refused' : status);
    },
    revision: opts.revision,
    subscribeRevision: opts.subscribeRevision,
  });
  const remeasured = createEmitter<[]>();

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
      const lens = attachPixelsLens(slot, first, { payloadFor: opts.payloadFor, sides });
      sides.attach(lens);
      return lens;
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      const aimed = aim(opts.payloadFor, request, document);
      if ('reason' in aimed) return aimed;
      const side = sideOf(request);
      const shot = sides.held(side, aimed.key) ?? (await sides.take(side, aimed));
      if ('reason' in shot) return shot;
      return { bitmap: shot.bitmap, dpr: aimed.payload.dpr, box: aimed.payload.box, at: aimed.hit.local };
    },
    remeasure() {
      for (const lens of sides.lenses()) lens.measure();
      remeasured.emit();
    },
  };
}
