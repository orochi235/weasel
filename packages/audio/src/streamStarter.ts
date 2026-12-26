import { createPart } from '@weasel-js/registry';
import { afterRamp, type Timers } from './audioTime';
import type { SourceLike, Starter, VoiceOptions } from './liveVoice';
import { checkSpan } from './param';
import type { StreamUrlOptions, VoiceHandle } from './types';

/** How `stream` makes its source, and which voice holds each element. */
export interface StreamStarters {
  /** The element a call names, made from a URL when it is one. */
  element(media: HTMLMediaElement | string, opts: StreamUrlOptions): HTMLMediaElement;
  /** A URL's element is made when the voice starts, so a play refused, dropped or stopped before then fetches
   *  nothing; it belongs to the engine, which aborts its download once the voice's playback ends. An element of the
   *  caller's is never unloaded. `started` runs once the element is routed into the voice, before it plays; what it
   *  returns runs once the voice's playback ends, however it ends. */
  starter(
    media: HTMLMediaElement | string, opts: StreamUrlOptions, started?: (el: HTMLMediaElement) => (() => void) | void,
  ): Starter;
  /** An element has one playhead: the voice streaming it now, to stop before
   *  another starts. Shared by every engine on the context. */
  streaming: WeakMap<HTMLMediaElement, VoiceHandle>;
  /** Mark the voice playing `el` as handing it to a new voice, which carries its playback on: when that voice ends
   *  next, by any path, it lets go of its wait, listeners and chain as any end does but leaves the element playing. */
  handOff(el: HTMLMediaElement): void;
}

/** A media element's playback as a voice source: `stop(when)` pauses once
 *  the audio clock reaches `when`, and the element ending, pausing, erroring or being reset ends the voice.
 *  `owned` for an element the engine made from a URL, whose download is aborted once playback ends. */
function mediaSource(
  ctx: BaseAudioContext, timers: Timers, el: HTMLMediaElement, node: AudioNode, into: AudioNode,
  over: (() => void) | void, owned: boolean, handoffs: WeakMap<HTMLMediaElement, Handoff>, carried: boolean,
): SourceLike {
  let ended = false;
  // Ended by a new voice taking the element over: it keeps playing, so it is neither paused nor unloaded.
  let handedOff = false;
  // Set once the element is seen playing, by its `playing` event or `play()` resolving, whichever comes first (the
  // event does), or from the start for a playback carried on from the voice that handed the element over: an end
  // before that was never heard.
  let began = carried;
  let failed = false;
  let cancelWait: (() => void) | null = null;
  // A pause from the page, its controls, or the OS. The event is queued, so one left over from the voice
  // this element played for before finds it playing again and is ignored.
  const onPause = (): void => { if (el.paused) finish(); };
  // A reset (a new `src`, or `load()`) pauses the element and fires `emptied` with no `pause`. Guarded the same way:
  // one queued from a source change before this voice started, or from a swap already playing again, is ignored.
  const onEmptied = (): void => { if (el.paused) finish(); };
  // Guarded the same way: one left queued from a playback since paused is not this voice's start.
  const onPlaying = (): void => { if (!el.paused) began = true; };
  // Likewise an end left queued by that playback: a restream from its start may still be seeking away from the end.
  const onEnded = (): void => { if (el.ended && !el.seeking) finish(); };
  // An error before playback began means the stream could not start; after, it ends a stream that was heard.
  const onError = (): void => {
    if (!began) failed = true;
    finish();
  };
  const finish = (): void => {
    if (ended) return;
    ended = true;
    cancelWait?.();
    cancelWait = null;
    if (handoffs.get(el) === handoff) handoffs.delete(el);
    if (!handedOff) el.pause();
    el.removeEventListener('ended', onEnded);
    el.removeEventListener('error', onError);
    el.removeEventListener('pause', onPause);
    el.removeEventListener('emptied', onEmptied);
    el.removeEventListener('playing', onPlaying, { capture: true });
    // With its listeners off: dropping the source and reloading aborts the download, and its `emptied` reaches no one.
    if (owned && !handedOff) {
      el.removeAttribute('src');
      el.load();
    }
    over?.();
    // Queued, as a source node's `onended` is: the engine may be inside the
    // teardown that called `stop()`.
    queueMicrotask(() => (shim.onended as (() => void) | null)?.());
  };
  const shim: SourceLike = {
    onended: null,
    get unheard() { return began ? false : failed ? 'failed' : true; },
    stop(when?: number) {
      if (ended) return;
      cancelWait?.();
      // On the audio clock, as a fade or a steal's cut is: a suspended clock holds the wait, and only a close ends it early.
      cancelWait = when !== undefined && when > ctx.currentTime
        ? afterRamp(ctx, timers, when, finish)
        : null;
      if (!cancelWait) finish();
    },
    // A steal withdrawn: the stream has no stop booked, so nothing waits for one.
    unstop() {
      cancelWait?.();
      cancelWait = null;
    },
    disconnect() {
      try { node.disconnect(into); } catch { /* not wired */ }
    },
  };
  const handoff: Handoff = {
    handOff: () => { handedOff = true; },
    heard: () => handedOff && began && !el.paused,
  };
  handoffs.set(el, handoff);
  el.addEventListener('ended', onEnded);
  el.addEventListener('error', onError);
  el.addEventListener('pause', onPause);
  el.addEventListener('emptied', onEmptied);
  // Capturing, so it runs ahead of the caller's own `playing` listeners on the element, which may stop this voice.
  el.addEventListener('playing', onPlaying, { capture: true });
  el.play().then(() => { if (!ended) began = true; }, (err: unknown) => {
    if (ended) return;
    // Playing again, by a swap the caller made after this call: that playback's own events decide.
    if (!el.paused && !el.error) return;
    // A reset or a pause before it started: stopped, not refused.
    if (isAbort(err)) {
      finish();
      return;
    }
    console.warn(`@weasel-js/audio: a stream would not start — ${String(err)}`);
    failed = true;
    finish();
  });
  return shim;
}

/** How a stream's voice hands its element to the next voice. */
interface Handoff {
  /** Its next end leaves the element playing. */
  handOff(): void;
  /** Handed off while it had begun and the element plays on: the next voice carries on a playback already heard. */
  heard(): boolean;
}

const isAbort = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError';

// Chromium's setter throws outside 1/16–16, a range every browser takes.
const MAX_ELEMENT_RATE = 16;

// An element can be routed into a context once, ever: the node is kept for the element's lifetime
// and handed from voice to voice, across every engine on that context.
const routedIn = createPart((_ctx: BaseAudioContext) => ({
  mediaSources: new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>(),
  streaming: new WeakMap<HTMLMediaElement, VoiceHandle>(),
  /** How to end the voice playing each element without pausing it. */
  handoffs: new WeakMap<HTMLMediaElement, Handoff>(),
}));

export function createStreamStarters(ctx: AudioContext, timers: Timers): StreamStarters {
  const { mediaSources, streaming, handoffs } = routedIn(ctx);
  const element = (media: HTMLMediaElement | string, opts: StreamUrlOptions): HTMLMediaElement => {
    if (typeof media !== 'string') return media;
    const el = new Audio();
    if (opts.crossOrigin !== undefined) el.crossOrigin = opts.crossOrigin;
    el.preload = 'auto';
    el.src = media;
    return el;
  };
  return {
    element,
    starter(media, opts, started) {
      // Read at the call, where `restream` checked them: the voice starts later, and the caller's object may change.
      const { loop, offset, crossOrigin } = opts;
      return {
        ready: () => true,
        start(voice) {
          const el = element(media, { crossOrigin });
          let node = mediaSources.get(el);
          if (!node) {
            node = ctx.createMediaElementSource(el);
            mediaSources.set(el, node);
          }
          if (loop !== undefined) el.loop = loop;
          if (offset !== undefined) el.currentTime = offset / 1000;
          // Detune does nothing on a stream, so a detune leaves alone a rate the caller set on the element.
          voice.retune = (change) => {
            if (change === 'detune') return;
            el.playbackRate = Math.min(MAX_ELEMENT_RATE, Math.max(1 / MAX_ELEMENT_RATE, voice.rate));
          };
          voice.retune();
          const into = voice.out!.input!;
          node.connect(into);
          const earlier = handoffs.get(el);
          const over = started?.(el);
          // Read after `started` has handed the element over: no `playing` event comes for an element already playing.
          const carried = earlier?.heard() ?? false;
          return mediaSource(ctx, timers, el, node, into, over, typeof media === 'string', handoffs, carried);
        },
      };
    },
    streaming,
    handOff(el) {
      handoffs.get(el)?.handOff();
    },
  };
}

/** `engine.stream`: `media` as a new voice through `launch`, which stops whatever voice was streaming the
 *  element once it starts. */
export function restream(
  streams: StreamStarters,
  launch: (opts: VoiceOptions, starter: Starter) => VoiceHandle,
  media: HTMLMediaElement | string,
  opts: StreamUrlOptions,
): VoiceHandle {
  checkSpan('stream offset', opts.offset);
  // Setting it on a loaded element restarts its load and loses its playhead, so it is the caller's to set first.
  if (typeof media !== 'string' && opts.crossOrigin !== undefined) {
    throw new TypeError(
      "@weasel-js/audio: stream takes crossOrigin only with a URL; set an element's crossOrigin before its src",
    );
  }
  // A wider options object (a `PlayOptions` variable) can still carry `when`: an element cannot be booked against the
  // audio clock, so it is refused before anything launches and an earlier stream of the element plays on.
  const loose = opts as StreamUrlOptions & { when?: unknown; detune?: unknown };
  if (loose.when !== undefined) {
    throw new TypeError('@weasel-js/audio: stream takes no `when`; a media element cannot be booked against the audio clock');
  }
  // `detune` does nothing on a stream, so it never reaches the voice.
  const voiceOpts: StreamUrlOptions = { ...opts };
  delete (voiceOpts as { detune?: unknown }).detune;
  // The earlier stream ends only once this one has started, so one that throws or drops, at the call or
  // as it comes due, leaves it playing. It is handed the element without a pause: the two share one playhead, so
  // the element plays straight on, and this voice's `play()` refused while it does is no failure. A URL's element
  // is made by the starter as the voice starts, so a play refused, dropped or stopped before then fetches nothing.
  const handle: VoiceHandle = launch(voiceOpts, streams.starter(media, voiceOpts, (routed) => {
    const earlier = streams.streaming.get(routed);
    streams.streaming.set(routed, handle);
    if (earlier) {
      streams.handOff(routed);
      earlier.stop();
    }
    // An ended voice must not stay reachable through an element the page keeps, with its engine behind it.
    return () => { if (streams.streaming.get(routed) === handle) streams.streaming.delete(routed); };
  }));
  return handle;
}
