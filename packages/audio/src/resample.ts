/** Zero crossings of the interpolating sinc kept on each side, counted at the lower of the two rates. */
const HALF_TAPS = 16;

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
 * `buffer` at `ctx`'s sample rate, or `buffer` itself where it already is. Windowed-sinc interpolation with its
 * cutoff at the lower of the two Nyquist frequencies, so a downsample does not alias. The channel count and the
 * duration are kept, and the samples are scaled by source rate / context rate, so a sum over them (what a
 * convolution takes) comes out the same at either rate.
 */
export function resampleBuffer(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const from = buffer.sampleRate;
  const to = ctx.sampleRate;
  if (from === to) return buffer;
  /** Source samples per output sample. */
  const step = from / to;
  /** The cutoff, as a fraction of the source's Nyquist frequency. */
  const band = Math.min(1, to / from);
  /** How far the kernel reaches each side, in source samples. */
  const reach = HALF_TAPS / band;
  const length = Math.max(1, Math.round(buffer.length / step));
  const out = ctx.createBuffer(buffer.numberOfChannels, length, to);
  const last = buffer.length - 1;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch);
    const dst = new Float32Array(length);
    for (let n = 0; n < length; n += 1) {
      const x = n * step;
      const lo = Math.max(0, Math.ceil(x - reach));
      const hi = Math.min(last, Math.floor(x + reach));
      let acc = 0;
      for (let k = lo; k <= hi; k += 1) {
        const d = x - k;
        acc += src[k] * band * sinc(band * d) * blackman(d / reach);
      }
      dst[n] = acc * step;
    }
    out.getChannelData(ch).set(dst);
  }
  return out;
}
