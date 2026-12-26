---
'@weasel-js/audio': patch
---

An insert index with a fraction is truncated toward 0 before it is compared with the slot's place, so moving a slot to where it already is changes nothing.

<!-- entry: fix -->
