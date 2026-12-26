---
'@weasel-js/audio': major
---

`biquadResponseDb` answers `NaN` for a frequency outside 0 to Nyquist, as a node's `getFrequencyResponse` does, rather than a mirrored lower frequency's response.

<!-- entry: breaking fix -->
