---
'@weasel-js/audio': major
---

A synth voice's filter whose envelope sweeps its cutoff takes each new cutoff at once, so a lowpass swept to 0 Hz goes silent and one swept past Nyquist passes the signal unchanged.

<!-- entry: fix -->
