---
'@weasel-js/ui': minor
'@weasel-js/ui-input': minor
---

A selection panel's flag bar turns a mixed flag off in every node when another flag is soloed, and a canceled sweep puts each node back as it was

`SegmentedBar` `each` items take `mixed`, and a sweeping bar takes `sweepEdit` (`begin`, `commit`, `cancel`) to run each sweep as one edit of the consumer's own.

<!-- entry: fix api -->
