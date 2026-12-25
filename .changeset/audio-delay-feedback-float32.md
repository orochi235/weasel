---
'@weasel-js/audio': major
---

A delay refuses a feedback so close to ±1 that its float32 param would hold exactly ±1 and repeat forever, as it refuses ±1 itself.

A feedback just inside ±1 that was taken before is now refused; keep it far enough inside ±1 that float32 does not round it to ±1.

<!-- entry: breaking fix -->
