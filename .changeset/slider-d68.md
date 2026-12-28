---
"@weasel-js/ui": patch
---

Straight Slider stop labels shift inward whenever they would extend past the track.

The labels no longer carry `data-edge`, so a stylesheet that selects on it stops matching.

<!-- entry: rank=10 fix visual -->
