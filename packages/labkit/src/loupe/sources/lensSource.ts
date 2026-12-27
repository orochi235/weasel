import type {
  LensIds,
  LensReadout,
  LensSettings,
  LensSourceKind,
  LoupePoint,
} from '../lens/lensTypes';

/** `true`, or the reason the source cannot answer. It is the one availability
 *  shape, shared with the lens actions' `sourceAvailable`. */
export type LensSourceStatus = true | string;

/** What a lens asks its source to show, sent on attach and on every change. */
export interface LensSourceRequest<C> {
  lensId: string;
  /** In client px. */
  reticle: LoupePoint;
  factor: number;
  /** The interior, in CSS px. */
  size: { width: number; height: number };
  /** Client px per CSS px of the interior on each axis, where an ancestor transform scales it: a source draws at the
   *  factor over this, so the page shows the lens at `factor`. Negative on an axis a reflection runs backward: a source
   *  that is not reflected there too draws mirrored about the lens's middle (`lensMirror`). */
  slotScale: { x: number; y: number };
  /** Null: the story as it is. */
  conditions: C | null;
  dpr: number;
  /** The document `reticle`'s client px are in. A source that routes by hit test reads it where the lens has no cell
   *  of its own to say, as when it only captures; omitted, the page's own. */
  doc?: Document;
}

/**
 * A pixels source's capture of a lens's patch. The source owns `bitmap`: it is
 * good until the source's next capture for the same lens side (its lens, DPR,
 * and whether it is compared) or until the source drops the shot, and the
 * source closes it then. Read it when the capture resolves; a caller keeping it
 * past that, across an `await` or for a later frame, copies it
 * (`createImageBitmap(bitmap)`) and closes its copy.
 */
export interface LensCapture {
  bitmap: ImageBitmap;
  dpr: number;
  /** What the bitmap covers, in host px: more than the host's own box where the capture rounded that out. */
  box: { width: number; height: number };
  /** The reticle in host px. */
  at: LoupePoint;
  /** Interior CSS px the source's lens shows each host px at, on each axis, which what is drawn over it lines up with.
   *  Omitted, the request's `factor`. */
  drawn?: { x: number; y: number };
  /** The axes on which the source's lens shows the bitmap mirrored about its middle, as what is drawn over it is too.
   *  Omitted, neither. */
  mirrored?: { x: boolean; y: boolean };
}

/** The lens a color is read through: its id, where it aims in client px, and the document those px are in. */
export type LensSampler = Pick<LensSourceRequest<unknown>, 'lensId' | 'reticle' | 'doc'>;

/** A source attached to one lens cell: takes each new request, and lets go of the cell on `detach`. */
export interface LensSourceHandle<C> {
  update(request: LensSourceRequest<C>): void;
  detach(): void;
}

/** What every lens source has, whatever it produces. */
export interface LensSourceBase<C> {
  readonly kind: LensSourceKind;
  /** Shown on the lens chrome: "Live", "Pixels 2×". */
  label(request: LensSourceRequest<C>): string;
  /** Whether the source can answer. `at` names a lens and where it aims: a source that hands lenses to others answers
   *  for the one it would hand that lens to, so a lens can fall back where nothing under it answers. A plain source
   *  ignores it, and without it the answer is the source's as a whole. */
  status(at?: LensSampler): LensSourceStatus;
  /** What the source makes for a lens aiming at `at`, where that differs from `produces`: a source that hands lenses
   *  to others answers for the one under `at`. Omitted, `produces`. */
  producesAt?(at: LensSampler): 'dom' | 'pixels';
  subscribe(listener: () => void): () => void;
  attach(slot: HTMLElement, request: LensSourceRequest<C>): LensSourceHandle<C>;
  /** Required when `produces` is `'pixels'`. Answers why when there is no capture to give. The bitmap stays the
   *  source's; see `LensCapture`. Calls overlap, for different lenses, sides and DPRs: Difference asks for both of its
   *  sides at once. Each answers for its own request's `conditions`, so a source that changes a renderer it shares to
   *  take a capture queues its captures itself. */
  capture?(request: LensSourceRequest<C>): Promise<LensCapture | { reason: string }>;
  /** The color the source shows at `client` (client px) as `#rrggbb`, or null where it shows nothing or cannot say:
   *  what the eyedropper picks. A source with none leaves the eyedropper to its host. `through` names the lens that
   *  shows `client`, for a pick inside one: a source that hands lenses to others answers from the one it handed that
   *  lens to, whatever lies under `client` itself. `doc` is the document `client` is in, which a source that routes by
   *  hit test needs where a lab spans windows; omitted, `through`'s, else the page's own. */
  sample?(client: LoupePoint, through?: LensSampler, doc?: Document): string | null;
  /** Reads again whatever the source reads through a live getter, telling its subscribers when that changed. Its
   *  host calls it after each render, since a getter can start answering differently with no lens attached. */
  refresh?(): void;
}

/** What renders a lens's patch: a Live render into the interior, or pixels captured elsewhere. */
export type LensSource<C> = LensSourceBase<C> &
  (
    | { readonly produces: 'dom' }
    | { readonly produces: 'pixels'; capture: NonNullable<LensSourceBase<C>['capture']> }
  );

/** The sources a host offers its lenses, by kind. */
export type LensSources<C> = Partial<Record<LensSourceKind, LensSource<C>>>;

/** What a lens's interior is drawn from: its ids, settings, the host's sources, where it aims and its size. */
export interface LensSlotProps<C> {
  lens: LensIds;
  settings: LensSettings<C>;
  sources: LensSources<C>;
  reticle: LoupePoint;
  size: { width: number; height: number };
  /** Client px per CSS px of the interior, on each axis, negative where a reflection runs it backward. */
  slotScale: { x: number; y: number };
  describe: (c: C, at: LensDescribeContext) => string;
}

/** What a lens's comparison is named against: the lens, where it aims, and the source it really shows. */
export interface LensDescribeContext {
  lensId: string;
  /** In client px. */
  reticle: LoupePoint;
  /** The kind of source the lens shows, after any fallback; Difference always shows Pixels. */
  source: LensSourceKind | null;
}

/** Every source kind, in the order a lens falls back through them. */
export const LENS_SOURCE_KINDS: readonly LensSourceKind[] = [
  'live',
  'pixels',
  'revision',
  'reference',
];

const KIND_LABEL: Record<LensSourceKind, string> = {
  live: 'Live',
  pixels: 'Pixels',
  revision: 'Revision',
  reference: 'Reference',
};

/** How a lens says a source cannot answer: "Pixels unavailable: install playwright". */
export const unavailableText = (kind: LensSourceKind, reason: string): string =>
  `${KIND_LABEL[kind]} unavailable: ${reason}`;

/** Why a pixels source that implements no `capture` cannot answer. */
export const NO_CAPTURE = 'the source has no capture';

/** `source.status(at)`, or 'not provided' with no source. `at` names the lens asking, where there is one. */
export function sourceStatus<C>(
  source: LensSource<C> | undefined,
  at?: LensSampler,
): LensSourceStatus {
  return source ? source.status(at) : 'not provided';
}

/** {@link sourceStatus} for what reads a source's captures, the Difference view and the Pixel grid: a source with no
 *  `capture`, or one that makes DOM for the lens at `at`, cannot answer them. */
export function captureStatus<C>(
  source: LensSource<C> | undefined,
  at?: LensSampler,
): LensSourceStatus {
  const status = sourceStatus(source, at);
  if (status !== true) return status;
  if (!source?.capture) return NO_CAPTURE;
  return at && source.producesAt?.(at) === 'dom' ? NO_CAPTURE : true;
}

/** Why a lens offers no Token or Contrast readout: its host draws none of its own. */
export const NO_HOST_READOUT = 'this host draws no such readout';

/** `true` when a lens can draw `readout`, else why not: Token and Contrast are the host's own, which it draws or does
 *  not (`host`), and the Pixel grid needs a Pixels source. */
export function readoutStatus<C>(
  readout: LensReadout,
  host: boolean,
  sources: LensSources<C>,
  at?: LensSampler,
): LensSourceStatus {
  if (readout !== 'grid') return host ? true : NO_HOST_READOUT;
  const pixels = captureStatus(sources.pixels, at);
  return pixels === true ? true : unavailableText('pixels', pixels);
}

/** What a lens shows: the source it wanted when that answers, else the first
 *  that does. */
export interface LensResolution<C> {
  source: LensSource<C> | null;
  /** Why the wanted source was not used; null when it was. */
  reason: string | null;
}

/** The source `wanted` names when it answers, else the first that does, with why `wanted` did not. With `at`, each
 *  source answers for the lens it names, as it would route it. */
export function resolveSource<C>(
  wanted: LensSourceKind,
  sources: LensSources<C>,
  at?: LensSampler,
): LensResolution<C> {
  const status = (kind: LensSourceKind) => sourceStatus(sources[kind], at);
  const own = status(wanted);
  if (own === true) return { source: sources[wanted] ?? null, reason: null };
  const fallback = LENS_SOURCE_KINDS.find((k) => k !== wanted && status(k) === true);
  return {
    source: fallback ? (sources[fallback] ?? null) : null,
    reason: unavailableText(wanted, own),
  };
}

/** What a lens shows: the source its settings resolve to, except that Difference
 *  compares two Pixels captures whatever the lens's source, so it shows Pixels
 *  or why Pixels cannot answer. */
export function shownSource<C>(
  settings: LensSettings<C>,
  sources: LensSources<C>,
  at?: LensSampler,
): LensResolution<C> {
  if (settings.compare === null || settings.view !== 'difference')
    return resolveSource(settings.source, sources, at);
  const pixels = sources.pixels;
  const status = captureStatus(pixels, at);
  if (status === true) return { source: pixels ?? null, reason: null };
  return { source: null, reason: unavailableText('pixels', status) };
}

/** One request per side-by-side cell: a source making pixels for this lens gets one per DPR, any
 *  other source one. Each cell takes an equal share of the interior's width. A
 *  comparison seen in Split or Difference is one pair at the first DPR, so its
 *  two sides always show the same DPR. */
export function requestsOf<C>(
  source: LensSource<C> | null,
  lens: LensIds,
  settings: LensSettings<C>,
  reticle: LoupePoint,
  size: { width: number; height: number },
  slotScale: { x: number; y: number },
): LensSourceRequest<C>[] {
  const paired = settings.compare !== null && settings.view !== 'swap';
  const produces = source?.producesAt?.({ lensId: lens.lensId, reticle }) ?? source?.produces;
  const dprs = !paired && produces === 'pixels' && settings.dprs.length > 0 ? settings.dprs : null;
  const each = dprs ?? [settings.dprs[0] ?? 1];
  return each.map((dpr) => ({
    lensId: lens.lensId,
    reticle,
    factor: settings.factor,
    size: { width: size.width / each.length, height: size.height },
    slotScale,
    conditions: settings.compare,
    dpr,
  }));
}
