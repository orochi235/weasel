---
"@weasel-js/audio": patch
---

Resampling an impulse keeps content up to 95% of the lower Nyquist at its level, as documented, where a tone at 93.75% used to come out 0.8 dB down.

<!-- entry: fix -->
