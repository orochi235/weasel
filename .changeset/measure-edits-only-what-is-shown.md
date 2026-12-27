---
'@weasel-js/measure': patch
---

Measuring needs a layer that exists and is shown, and a measurement drag ends without a write once its measurement is hidden, replaced, or moved to another layer

The Measure action is disabled on a hidden or missing layer, and a drawing is discarded when its layer goes mid-drag.

<!-- entry: fix -->
