import { node, type FakeNode } from './fakeNode';

export interface FakeAnalyser extends FakeNode {
  fftSize: number;
  readonly frequencyBinCount: number;
  getByteFrequencyData(out: Uint8Array): void;
  getByteTimeDomainData(out: Uint8Array): void;
  getFloatTimeDomainData(out: Float32Array): void;
}

/** Analyser output: a constant for every bin, or a function of bin index and
 *  the analyser's bin count (`frequencyBinCount` for frequency data, `fftSize`
 *  for time-domain data) so index and window-size math is observable. */
export type FakeAnalyserBytes = number | ((index: number, length: number) => number);

// Writes at most `bins` elements, as the specification requires: an oversized
// array keeps whatever was in the tail, it does not get more data. A bin's value
// depends on the analyser, never on the length of the array it is read into.
const fill = (out: Uint8Array, bins: number, spec: FakeAnalyserBytes): void => {
  const n = Math.min(out.length, bins);
  for (let i = 0; i < n; i += 1) {
    out[i] = typeof spec === 'function' ? spec(i, bins) : spec;
  }
};

/** Float time-domain samples: a constant, or a function of sample index and `fftSize`. */
export type FakeAnalyserFloats = number | ((index: number, length: number) => number);

/** An analyser reporting whatever `bytes()` holds at the time of each read. Its float time-domain samples are
 *  `floats()` where that gives any, and otherwise the bytes read back as samples, `(byte - 128) / 128`. */
export function createFakeAnalyser(
  bytes: () => FakeAnalyserBytes,
  floats: () => FakeAnalyserFloats | null = () => null,
): FakeAnalyser {
  const a = node('analyser', {
    fftSize: 2048,
    getByteFrequencyData(out: Uint8Array) { fill(out, a.fftSize / 2, bytes()); },
    getByteTimeDomainData(out: Uint8Array) { fill(out, a.fftSize, bytes()); },
    getFloatTimeDomainData(out: Float32Array) {
      const given = floats();
      const n = Math.min(out.length, a.fftSize);
      if (given !== null) {
        for (let i = 0; i < n; i += 1) out[i] = typeof given === 'function' ? given(i, a.fftSize) : given;
        return;
      }
      const b = new Uint8Array(n);
      fill(b, a.fftSize, bytes());
      for (let i = 0; i < n; i += 1) out[i] = (b[i] - 128) / 128;
    },
  });
  Object.defineProperty(a, 'frequencyBinCount', {
    get: () => a.fftSize / 2,
    enumerable: true,
  });
  return a as unknown as FakeAnalyser;
}
