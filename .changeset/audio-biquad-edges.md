---
"@weasel-js/audio": patch
---

`biquadCoefficients` gives the flat gain a `BiquadFilterNode` runs with its frequency at 0 Hz or below, or at Nyquist or past it (a lowpass at 0 Hz passes nothing, one at Nyquist passes everything), where it used to nudge the frequency just inside the band and draw a curve the node does not produce. Worklet synth voices whose filter envelope sweeps to either end now sound as node voices do. It throws a `RangeError` on a `NaN` frequency, Q or gain rather than returning `NaN` coefficients.

<!-- entry: rank=-5 fix -->
