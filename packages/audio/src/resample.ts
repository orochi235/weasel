/** Zero crossings of the interpolating sinc kept on each side, counted at the lower of the two rates. The Blackman
 *  transition is about 5.5 / HALF_TAPS of Nyquist wide and ends at Nyquist, so the passband is flat to
 *  1 - 5.5 / HALF_TAPS: 110 puts that edge at 95% (within 0.03% there, -73 dB at Nyquist). 64 left it at about 91.4%,
 *  already 0.8 dB down at 93.75%. The cost is about 1.7 times the taps, in a conversion done once per impulse. */
const HALF_TAPS = 110;

/** The cutoff, as a fraction of the lower Nyquist: half the Blackman window's transition (about 5.5 / HALF_TAPS of
 *  Nyquist) below it, so the transition ends at the lower Nyquist rather than straddling it and folding its top
 *  half back down. */
const CUTOFF = 1 - 2.75 / HALF_TAPS;

const sinc = (x: number): number => {
  if (x === 0) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
};

/** A Blackman window over -1..1, 0 outside it. */
const blackman = (u: number): number => {
  if (!(u > -1 && u < 1)) return 0;
  const t = Math.PI * (u + 1);
  return 0.42 - 0.5 * Math.cos(t) + 0.08 * Math.cos(2 * t);
};

/**
 * `buffer` at `ctx`'s sample rate, or `buffer` itself where it already is. Windowed-sinc interpolation whose
 * transition band ends at the lower of the two Nyquist frequencies, so a downsample does not alias and an upsample
 * makes no images above the source's Nyquist; content in the top 5% below it is rolled off. The channel count and the
 * duration are kept, and a sum over the samples (what a convolution takes) comes out the same at either rate: each
 * source frame's contribution is divided by the total of its kernel weights that land on output frames, which is
 * about 1 inside the buffer and less where the kernel runs off either end of it.
 */
export function resampleBuffer(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const from = buffer.sampleRate;
  const to = ctx.sampleRate;
  if (from === to) return buffer;
  /** Source samples per output sample. */
  const step = from / to;
  /** The cutoff, as a fraction of the source's Nyquist frequency. */
  const band = Math.min(1, to / from) * CUTOFF;
  /** How far the kernel reaches each side, in source samples. */
  const reach = HALF_TAPS / band;
  const last = buffer.length - 1;
  // An output frame within half a step of the last source frame, or that frame's kernel total can come near zero.
  const length = Math.max(1, Math.round(buffer.length / step), Math.ceil(last / step - 0.5) + 1);
  const weight = (d: number): number => band * sinc(band * d) * blackman(d / reach) * step;
  /** 1 over each source frame's kernel total across the output frames there are. */
  const share = new Float64Array(buffer.length);
  for (let k = 0; k <= last; k += 1) {
    const lo = Math.max(0, Math.ceil((k - reach) / step));
    const hi = Math.min(length - 1, Math.floor((k + reach) / step));
    let total = 0;
    for (let n = lo; n <= hi; n += 1) total += weight(n * step - k);
    share[k] = Math.abs(total) > 1e-9 ? 1 / total : 0;
  }
  const out = ctx.createBuffer(buffer.numberOfChannels, length, to);
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch);
    const dst = new Float32Array(length);
    for (let n = 0; n < length; n += 1) {
      const x = n * step;
      const lo = Math.max(0, Math.ceil(x - reach));
      const hi = Math.min(last, Math.floor(x + reach));
      let acc = 0;
      for (let k = lo; k <= hi; k += 1) acc += src[k] * share[k] * weight(x - k);
      dst[n] = acc;
    }
    out.getChannelData(ch).set(dst);
  }
  return out;
}
