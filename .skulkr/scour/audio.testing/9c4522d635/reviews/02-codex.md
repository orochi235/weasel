# Single review pass for `audio.testing`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 14 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Test clocks, fake source lifecycle, and signal measurements | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. The smallest accepted FFT window reports zero power for every input

[spectrum.ts](packages/audio/src/testing/spectrum.ts#L44) · Low · Source-traced, arithmetic checked

The spectrum helper accepts a window size of two. At that size the Hann window multiplies both samples by zero, producing the same zero-power spectrum for audible input and silence. A test using the smallest documented window can therefore silently mismeasure the signal. A read-only calculation confirmed the two coefficients are zero.

No browser tests were run.
