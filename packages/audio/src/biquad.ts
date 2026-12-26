import { checkFilterType } from './patchCheck';

/** A biquad's coefficients, already divided by `a0`. */
export interface BiquadCoefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

const NODE_GAIN_DB = 40 * Math.log10(3.4028234663852886e38);

function checkNumber(what: string, value: number): void {
  if (Number.isNaN(value)) throw new RangeError(`@weasel-js/audio: a biquad ${what} is a number, not NaN`);
}

/** The flat gain a node of `type` runs with its cutoff at Nyquist or past it (`top`), or at 0 Hz or below,
 *  where its formulas meet at their limit (Chromium's and Firefox's `Biquad`). */
function edgeGain(type: BiquadFilterType, top: boolean, A: number): number {
  switch (type) {
    case 'lowpass': return top ? 1 : 0;
    case 'highpass': return top ? 0 : 1;
    case 'bandpass': return 0;
    case 'lowshelf': return top ? A * A : 1;
    case 'highshelf': return top ? 1 : A * A;
    case 'peaking':
    case 'notch':
    case 'allpass': return 1;
    default:
      checkFilterType(type);
      return 1;
  }
}

const finite = (c: BiquadCoefficients): boolean =>
  Number.isFinite(c.b0) && Number.isFinite(c.b1) && Number.isFinite(c.b2) && Number.isFinite(c.a1) && Number.isFinite(c.a2);

/** The types that read `Q` as a plain quality factor rather than dB. */
const PLAIN_Q: ReadonlySet<BiquadFilterType> = new Set(['bandpass', 'notch', 'allpass', 'peaking']);

/** The flat gain a node of a plain-Q `type` runs at Q 0 or below, the limit of its formula as Q falls to 0. */
function zeroQGain(type: BiquadFilterType, A: number): number {
  switch (type) {
    case 'bandpass': return 1;
    case 'notch': return 0;
    case 'allpass': return -1;
    default: return A * A;
  }
}

/**
 * The coefficients a `BiquadFilterNode` of `type` runs at `frequency`, by the
 * formulas in the Web Audio specification. `Q` is in dB for a lowpass or a
 * highpass and a plain quality factor for the rest, as it is on the node, and
 * `gain` is dB, read by the shelves and the peaking filter only. Pass `into`
 * to have them written to an object you keep, which allocates nothing. At a
 * `frequency` of 0 or less, or at Nyquist or past it, and at a plain `Q` of 0
 * or less, they are the flat gain a node runs there. Throws a `RangeError` on a `type` the node does not have,
 * or a `frequency`, `Q` or `gain` that is NaN.
 */
export function biquadCoefficients(
  type: BiquadFilterType,
  frequency: number,
  sampleRate: number,
  Q = 1,
  gain = 0,
  into: BiquadCoefficients = { b0: 0, b1: 0, b2: 0, a1: 0, a2: 0 },
): BiquadCoefficients {
  checkNumber('frequency', frequency);
  checkNumber('Q', Q);
  checkNumber('gain', gain);
  // A node clamps its gain to 40·log10 of float32's largest value; past it, A or 1/A overflows.
  const A = 10 ** (Math.min(Math.max(gain, -NODE_GAIN_DB), NODE_GAIN_DB) / 40);
  if (!(frequency > 0 && frequency < sampleRate / 2)) {
    into.b0 = edgeGain(type, frequency > 0, A);
    into.b1 = into.b2 = into.a1 = into.a2 = 0;
    return into;
  }
  // Strictly inside (0, Nyquist), where every formula below is finite, so the cutoff is used as given.
  const w0 = (2 * Math.PI * frequency) / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alphaQ = sin / (2 * Q);
  // Floored where 10^(Q/20) would underflow to 0, and alpha with it to Infinity.
  const alphaDb = sin / (2 * Math.max(10 ** (Q / 20), 1e-300));
  const shelf = sin * Math.SQRT2 * Math.sqrt(A);
  let b0 = (1 - cos) / 2;
  let b1 = 1 - cos;
  let b2 = b0;
  let a0 = 1 + alphaDb;
  let a1 = -2 * cos;
  let a2 = 1 - alphaDb;
  if (type === 'highpass') {
    b0 = b2 = (1 + cos) / 2;
    b1 = -(1 + cos);
  } else if (type === 'peaking') {
    b0 = 1 + alphaQ * A;
    b1 = -2 * cos;
    b2 = 1 - alphaQ * A;
    a0 = 1 + alphaQ / A;
    a2 = 1 - alphaQ / A;
  } else if (type === 'lowshelf') {
    b0 = A * (A + 1 - (A - 1) * cos + shelf);
    b1 = 2 * A * (A - 1 - (A + 1) * cos);
    b2 = A * (A + 1 - (A - 1) * cos - shelf);
    a0 = A + 1 + (A - 1) * cos + shelf;
    a1 = -2 * (A - 1 + (A + 1) * cos);
    a2 = A + 1 + (A - 1) * cos - shelf;
  } else if (type === 'highshelf') {
    b0 = A * (A + 1 + (A - 1) * cos + shelf);
    b1 = -2 * A * (A - 1 + (A + 1) * cos);
    b2 = A * (A + 1 + (A - 1) * cos - shelf);
    a0 = A + 1 - (A - 1) * cos + shelf;
    a1 = 2 * (A - 1 - (A + 1) * cos);
    a2 = A + 1 - (A - 1) * cos - shelf;
  } else if (type === 'bandpass' || type === 'notch' || type === 'allpass') {
    // Bandpass, notch, and allpass share a denominator and differ above it.
    a0 = 1 + alphaQ;
    a2 = 1 - alphaQ;
    b0 = type === 'bandpass' ? alphaQ : type === 'notch' ? 1 : 1 - alphaQ;
    b1 = type === 'bandpass' ? 0 : -2 * cos;
    b2 = type === 'bandpass' ? -alphaQ : type === 'notch' ? 1 : 1 + alphaQ;
  } else if (type !== 'lowpass') {
    checkFilterType(type);
  }
  into.b0 = b0 / a0;
  into.b1 = b1 / a0;
  into.b2 = b2 / a0;
  into.a1 = a1 / a0;
  into.a2 = a2 / a0;
  // A plain Q at 0 or below has no formula, and one so small that a pole rounds onto the unit circle (or alpha
  // overflows) has only its limit left: the flat gain a node runs there.
  if (PLAIN_Q.has(type) && !(Q > 0 && finite(into) && Math.abs(into.a1) < 1 + into.a2 && into.a2 < 1)) {
    into.b0 = zeroQGain(type, A);
    into.b1 = into.b2 = into.a1 = into.a2 = 0;
  } else if (!finite(into)) {
    // A cutoff so near an end that the terms round away to 0 / 0: the end's flat gain, the formula's limit there.
    into.b0 = edgeGain(type, frequency > sampleRate / 4, A);
    into.b1 = into.b2 = into.a1 = into.a2 = 0;
  }
  return into;
}

/** How much a filter with coefficients `c` passes at `hz`, in dB. `NaN` for a frequency outside 0 to Nyquist
 *  (`sampleRate / 2`), as `BiquadFilterNode.getFrequencyResponse` marks one: past Nyquist the transfer function only
 *  repeats a mirrored lower frequency's response, which no signal at that rate has. */
export function biquadResponseDb(c: BiquadCoefficients, hz: number, sampleRate: number): number {
  if (!(hz >= 0 && hz <= sampleRate / 2)) return Number.NaN;
  const w = (2 * Math.PI * hz) / sampleRate;
  const c1 = Math.cos(w);
  const s1 = Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = Math.sin(2 * w);
  const num = (c.b0 + c.b1 * c1 + c.b2 * c2) ** 2 + (c.b1 * s1 + c.b2 * s2) ** 2;
  const den = (1 + c.a1 * c1 + c.a2 * c2) ** 2 + (c.a1 * s1 + c.a2 * s2) ** 2;
  return 10 * Math.log10(num / den);
}
