---
'@weasel-js/ui': minor
---

A slider's readout reads, holds, and steps typed numbers in value units, as a typed number field does.

A number typed past an `endless` end stays finite, held to `valueRange` or the declared `min` and `max`; only `display`'s word for infinity reaches the endless stop, as the arrow keys still do. The readout announces the value itself (none at an infinity), takes `+=` and `-=` through `onOffset` or onto the value, and honors `settleWhenIdle`, whose kit default is to commit once typing rests.

<!-- entry: fix behavior -->
