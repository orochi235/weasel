---
'@weasel-js/audio': patch
---

`biquadCoefficients`, and the worklet voices built on it, use a cutoff close to 0 Hz or Nyquist as given, and run a node's flat limit for a bandpass, notch, allpass or peaking Q of 0 or below, matching a native `BiquadFilterNode`.

<!-- entry: fix -->
