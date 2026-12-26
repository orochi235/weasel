---
'@weasel-js/audio': patch
---

A worker tick timer booked past about 25 days fires on time after a chunk of its wait wakes late, instead of waiting the late time out a second time.

<!-- entry: fix -->
