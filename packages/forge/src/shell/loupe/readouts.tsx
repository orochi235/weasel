import { messageOf } from '../../messageOf';
import { luminanceContrast, relativeLuminance, tryParseColor, wcagLevels } from '@weasel-js/paint';
import { useLatest } from '@weasel-js/react';
import { after, createEmitter } from '@weasel-js/registry';
import {
  type LensCapture,
  type LensReadoutProps,
  type LensSlotProps,
  type LensSource,
  type LensSourceRequest,
  type LoupePoint,
  readBitmap,
  requestsOf,
  useCaptureDelay,
  useFrameSchedule,
  useShownSource,
} from '@weasel-js/labkit/loupe';
import { readLinkedSources } from '@weasel-js/svg';
import { Fragment, useCallback, useContext, useEffect, useMemo, useReducer, useState, useSyncExternalStore } from 'react';
import { CssVarsStateContext } from '../cssVars/cssVarsState';
import type { ForgeComparison } from './conditions';
import { sheetsOf } from '../../styles/styleSheets';
import { colorAt, paintedText, paintsAt } from './paintedColor';
import { sameColor } from './computedValue';
import { tokenChain } from './tokenChain';
import { createStoryWatcher } from './storyWatcher';
import { trialAt } from './trialAt';

export const NO_TEXT = 'No text under the aim';
export const NO_BACKGROUND = 'No opaque background behind the text';
export const UNDETERMINED = 'The color here depends on paint the probe cannot resolve';
export const unreadable = (color: string) => `Cannot read the color "${color}"`;
export const NO_CAPTURE = 'No capture to read';
export const ONE_COLOR = 'No second color near the aim';
export const OUTSIDE = 'The aim is outside the capture';
export const NO_COLOR = 'No color under the aim';
export const NEEDS_LIVE = 'Token needs a Live source for changed conditions';
export const IN_FRAME = "Cannot read inside an isolated story's frame";

/** The contrast of text against what is drawn behind it, and what WCAG makes of it at the text's size. */
export interface TextContrast {
  ratio: number;
  aa: boolean;
  aaa: boolean;
  large: boolean;
}

/** The contrast of two colors in a capture. Pixels do not say whether they are text, so WCAG has no verdict on them. */
export interface PixelContrast {
  ratio: number;
}

/** A Contrast reading, or why there is none. */
export type ContrastReading = TextContrast | PixelContrast | { unavailable: string };

/** Pixels either side of the aim that a Pixels reading looks at: a 5×5 neighborhood. */
const REACH = 2;

/** WCAG's large text: 24px and up, or 18.66px and up when bold. */
function isLarge(style: CSSStyleDeclaration): boolean {
  const px = Number.parseFloat(style.fontSize);
  const w = style.fontWeight === 'bold' ? 700 : Number.parseInt(style.fontWeight, 10);
  return px >= 24 || (px >= 18.66 && w >= 700);
}

const luminanceAt = (d: Uint8ClampedArray, i: number) =>
  relativeLuminance((d[i] as number) / 255, (d[i + 1] as number) / 255, (d[i + 2] as number) / 255);

function ofPixels(capture: LensCapture | undefined, point: LoupePoint): PixelContrast | { unavailable: string } {
  const img = capture ? readBitmap(capture.bitmap) : null;
  if (!capture || !img) return { unavailable: NO_CAPTURE };
  const px = Math.floor(point.x * capture.dpr);
  const py = Math.floor(point.y * capture.dpr);
  if (px < 0 || py < 0 || px >= img.width || py >= img.height) return { unavailable: OUTSIDE };
  const { data, width, height } = img;
  const center = (py * width + px) * 4;
  let far = center;
  let best = 0;
  for (let y = Math.max(0, py - REACH); y <= Math.min(height - 1, py + REACH); y += 1) {
    for (let x = Math.max(0, px - REACH); x <= Math.min(width - 1, px + REACH); x += 1) {
      const i = (y * width + x) * 4;
      const d = [0, 1, 2].reduce((sum, c) => sum + ((data[i + c] as number) - (data[center + c] as number)) ** 2, 0);
      if (d > best) {
        best = d;
        far = i;
      }
    }
  }
  if (far === center) return { unavailable: ONE_COLOR };
  return { ratio: luminanceContrast(luminanceAt(data, center), luminanceAt(data, far)) };
}

/**
 * The contrast of what lies under a lens's aim. Over a Live source it is the
 * topmost text drawn at `point` inside `within` against what is drawn behind
 * it, each composited from every paint there (`paintsAt`, the list the Token
 * readout reads too), with its WCAG verdicts; over Pixels it is the ratio alone
 * of the pixel at `point`, in host px, to the most distant color within two
 * pixels of it in `capture`, and unavailable where they are all one color.
 */
export function contrastAt(source: 'live', at: { within?: HTMLElement; point: LoupePoint }): TextContrast | { unavailable: string };
export function contrastAt(source: 'pixels', at: { capture?: LensCapture; point: LoupePoint }): PixelContrast | { unavailable: string };
export function contrastAt(
  source: 'live' | 'pixels',
  at: { within?: HTMLElement; capture?: LensCapture; point: LoupePoint },
): ContrastReading {
  if (source === 'pixels') return ofPixels(at.capture, at.point);
  const { within } = at;
  const painted = within ? paintedText(paintsAt(within, at.point)) : null;
  if (!painted) return { unavailable: NO_TEXT };
  if ('unreadable' in painted) return { unavailable: unreadable(painted.unreadable) };
  if ('undetermined' in painted) return { unavailable: UNDETERMINED };
  const { text, background } = painted;
  if (background[3] < 1) return { unavailable: NO_BACKGROUND };
  const ratio = luminanceContrast(relativeLuminance(text[0], text[1], text[2]), relativeLuminance(background[0], background[1], background[2]));
  const large = isLarge(getComputedStyle(painted.element));
  return { ratio, ...wcagLevels(ratio, large), large };
}

/** A lens's own compared copy. A Split lens holds the compared render beside the base one, so the `~compared` copy is preferred. */
function copyIn(interior: HTMLElement | null): HTMLElement | undefined {
  const copies = Array.from(interior?.querySelectorAll<HTMLElement>('[data-fg-copy]') ?? []);
  return copies.find((c) => (c.getAttribute('data-fg-host') ?? '').endsWith('~compared')) ?? copies[0];
}

/** Where a lens's compared render sits at its aim, in client px: the interior's center, in Swap and Split alike, since each side renders the whole interior. */
function comparedAim(interior: HTMLElement | null): LoupePoint | null {
  const box = interior?.getBoundingClientRect();
  return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
}

/** A Live reading's subject: an element to read inside and the client point to read at, or why there is none. */
type LiveAim = { within?: HTMLElement; point: LoupePoint } | { unavailable: string };

/**
 * What a Live lens reads, and where in it: its compared copy at its aim when it has a comparison, else the main story
 * at the reticle. An isolated story renders in a frame of its own, whose document a readout cannot reach.
 */
function liveAim(
  interior: HTMLElement | null,
  settings: LensSlotProps<ForgeComparison>['settings'],
  reticle: LoupePoint,
): LiveAim {
  const aim =
    settings.compare === null
      ? { within: trialAt(reticle, interior?.ownerDocument)?.host, point: reticle }
      : { within: copyIn(interior), point: comparedAim(interior) ?? reticle };
  return aim.within?.classList.contains('fg-frame-host') ? { unavailable: IN_FRAME } : aim;
}

const verdict = (pass: boolean) => (pass ? 'pass' : 'fail');

function textOf(reading: ContrastReading): string {
  if ('unavailable' in reading) return reading.unavailable;
  const ratio = `${reading.ratio.toFixed(2)}:1`;
  if (!('aa' in reading)) return ratio;
  const base = `${ratio} · AA ${verdict(reading.aa)} · AAA ${verdict(reading.aaa)}`;
  return reading.large ? `${base} · large text` : base;
}

type Source = LensSource<ForgeComparison>;
type Request = LensSourceRequest<ForgeComparison>;

/** A reading of a capture, and what it answers. */
interface Answered {
  reading: ContrastReading;
  source: Source;
  request: Request;
  /** The story changes heard of when it was asked for. */
  tick: number;
}

/** Whether `got` answers `request` as things stand, by the fields labkit's Pixel grid keeps its own capture by. */
const answers = ({ source, request: asked, tick }: Answered, now: Source, request: Request, at: number): boolean =>
  source === now &&
  tick === at &&
  asked.lensId === request.lensId &&
  asked.reticle.x === request.reticle.x &&
  asked.reticle.y === request.reticle.y &&
  asked.conditions === request.conditions &&
  asked.factor === request.factor &&
  asked.size.width === request.size.width &&
  asked.size.height === request.size.height &&
  asked.dpr === request.dpr;

/** The contrast in a capture of `request`, or null with none and until the capture of it lands. */
function usePixelsContrast(source: Source | null, request: Request | undefined): ContrastReading | null {
  const [got, setGot] = useState<Answered | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const changed = () => setTick((n) => n + 1);
    const off = source?.subscribe(changed);
    return () => {
      off?.();
      // Nothing is heard of the source from here on, so a reading of it cannot stand for when it is shown again.
      changed();
    };
  }, [source]);
  const latest = useLatest(request);
  const captureDelay = useCaptureDelay();
  const { reticle, factor, conditions, dpr } = request ?? {};
  const { width: w, height: h } = request?.size ?? {};
  // biome-ignore lint/correctness/useExhaustiveDependencies: the request's fields and `tick` are the signal to capture again; the capture reads `latest`
  useEffect(() => {
    if (!latest.current || !source?.capture) return;
    const capture = source.capture.bind(source);
    let current = true;
    // At once the first time; after that, once whatever moved has come to rest, as the lens's own capture waits.
    const cancel = after(captureDelay(), () => {
      const asked = latest.current;
      if (!asked) return;
      const answer = (reading: ContrastReading) => {
        if (current) setGot({ reading, source, request: asked, tick });
      };
      void capture(asked).then(
        (shot) => answer('reason' in shot ? { unavailable: shot.reason } : contrastAt('pixels', { capture: shot, point: shot.at })),
        (err: unknown) => answer({ unavailable: `Capture failed: ${messageOf(err)}` }),
      );
    });
    return () => {
      current = false;
      cancel();
    };
  }, [source, reticle?.x, reticle?.y, factor, w, h, conditions, dpr, tick, latest, captureDelay]);
  return got && source && request && answers(got, source, request, tick) ? got.reading : null;
}

/** The Contrast readout: the WCAG ratio of what lies under the aim, and, for text on a Live lens, whether it passes AA and AAA. */
export function ContrastReadout({ lens, settings, sources, reticle, size, slotScale, interior }: LensReadoutProps<ForgeComparison>) {
  const { source } = useShownSource(settings, sources, { lensId: lens.lensId, reticle });
  const kind = source?.kind;
  const subscribe = useCallback((fn: () => void) => source?.subscribe(fn) ?? (() => {}), [source]);
  // A Live reading is of the page as it stands, read each render and again whenever the source says a story changed.
  const live = useSyncExternalStore(subscribe, () => {
    if (kind !== 'live') return null;
    const aim = liveAim(interior, settings, reticle);
    return textOf('unavailable' in aim ? aim : contrastAt('live', aim));
  });
  // The cell's own request, so a change to anything it is taken from (a DPR, the size) captures again.
  const cell = kind === 'pixels' ? requestsOf(source, lens, settings, reticle, size, slotScale)[0] : undefined;
  const request = cell && { ...cell, doc: interior?.ownerDocument };
  const pixels = usePixelsContrast(source, request);
  const text = pixels ? textOf(pixels) : live;
  return text ? <span className="fg-lens-contrast">{text}</span> : null;
}

/** A Token reading: the color's property, each custom property it passes through, and the value they end at. */
export type TokenReading = { steps: readonly string[] } | { unavailable: string };

/**
 * How the color under a lens's aim is declared, read from the DOM: the lens's compared copy, or the main story when
 * nothing is compared. A Pixels capture of changed conditions has no DOM to read.
 */
export function tokenAt(
  kind: 'live' | 'pixels',
  interior: HTMLElement | null,
  settings: LensSlotProps<ForgeComparison>['settings'],
  reticle: LoupePoint,
): TokenReading {
  if (kind === 'pixels' && settings.compare !== null) return { unavailable: NEEDS_LIVE };
  const aim = liveAim(interior, settings, reticle);
  if ('unavailable' in aim) return aim;
  const { within, point } = aim;
  const at = within ? colorAt(point, within) : null;
  if (!at) return { unavailable: NO_COLOR };
  if ('undetermined' in at) return { unavailable: UNDETERMINED };
  if (!tryParseColor(at.value)) return { unavailable: unreadable(at.value) };
  const chain = tokenChain(at);
  // The last declaration is the color only where it reads as the one computed: a `color-mix()`, a `var()` falling back
  // to a literal, or a value naming several tokens transforms what it names, so the chain ends on the computed color.
  const last = chain.at(-1)?.declared;
  const end = last !== undefined && sameColor(last, at.value) ? last : at.value;
  return { steps: [at.property, ...chain.slice(1).map((l) => l.property), end] };
}

const isToken = (step: string) => step.startsWith('--wzl-');

/**
 * Subscribes to `source`, and to every change in the look of the main story under `reticle`, told at most once a frame;
 * to the source alone where `reticle` is null. A Pixels source says only what makes a capture stale, which a hover or
 * a class change in the story does not.
 */
function useStoryChanges(source: Source | null, reticle: LoupePoint | null, doc: Document | undefined): (fn: () => void) => () => void {
  const schedule = useFrameSchedule(() => doc?.documentElement ?? null);
  const [{ changed, watch }] = useState(() => {
    const changed = createEmitter();
    const tell = () => changed.emit();
    return { changed, watch: createStoryWatcher(() => schedule(tell)) };
  });
  const point = useLatest(() => watch(reticle ? (trialAt(reticle, doc)?.host ?? null) : null));
  // After each render, and as the source speaks: another trial can come under a reticle that has not moved.
  useEffect(() => point.current());
  useEffect(() => () => watch(null), [watch]);
  return useCallback(
    (fn) => {
      const offs = [
        source?.subscribe(() => {
          point.current();
          fn();
        }),
        changed.subscribe(fn),
      ];
      return () => {
        for (const off of offs) off?.();
      };
    },
    [source, changed, point],
  );
}

/** Fetches the linked stylesheets a chain may have to read as written, while `reads`, and renders again once they are in. */
function useLinkedSources(reads: boolean, doc: Document | undefined): void {
  const [, reread] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!reads) return;
    let gone = false;
    void readLinkedSources(sheetsOf(doc ?? document)).then(() => {
      if (!gone) reread();
    });
    return () => {
      gone = true;
    };
  }, [reads, doc]);
}

/** The Token readout: the chain of tokens the color under the aim comes from, each token opening the CSS vars panel at it. */
export function TokenReadout({ lens, settings, sources, reticle, interior }: LensReadoutProps<ForgeComparison>) {
  const cssVars = useContext(CssVarsStateContext);
  const { source } = useShownSource(settings, sources, { lensId: lens.lensId, reticle });
  const kind = source?.kind;
  // Uncompared, a Pixels lens is read from the main story, as `tokenAt` has it.
  const readsStory = kind === 'pixels' && settings.compare === null;
  const subscribe = useStoryChanges(source, readsStory ? reticle : null, interior?.ownerDocument);
  const reads = kind === 'live' || kind === 'pixels';
  useLinkedSources(reads, interior?.ownerDocument);
  const json = useSyncExternalStore(subscribe, () =>
    kind === 'live' || kind === 'pixels' ? JSON.stringify(tokenAt(kind, interior, settings, reticle)) : null,
  );
  const reading = useMemo(() => (json === null ? null : (JSON.parse(json) as TokenReading)), [json]);
  if (!reading) return null;
  if ('unavailable' in reading) return <span className="fg-lens-token">{reading.unavailable}</span>;
  return (
    <span className="fg-lens-token">
      {reading.steps.map((step, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a step can come up twice, as `color` does through `currentColor`
        <Fragment key={i}>
          {i > 0 ? ' ← ' : null}
          {isToken(step) && i < reading.steps.length - 1 ? (
            <button type="button" className="fg-lens-token__link" onClick={() => cssVars?.reveal(step)}>
              {step}
            </button>
          ) : (
            step
          )}
        </Fragment>
      ))}
    </span>
  );
}

/** What a lens draws for the readouts it has on, other than the Pixel grid, which the lens draws itself. */
export function renderReadouts(props: LensReadoutProps<ForgeComparison>) {
  const { readouts } = props.settings;
  return (
    <>
      {readouts.includes('token') ? <TokenReadout {...props} /> : null}
      {readouts.includes('contrast') ? <ContrastReadout {...props} /> : null}
    </>
  );
}
