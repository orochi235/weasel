---
'@weasel-js/audio': patch
---

A `setGain` ramp on a voice booked ahead runs from the call on every backend, so the voice starts partway through it rather than at its target on nodes.

<!-- entry: fix -->
