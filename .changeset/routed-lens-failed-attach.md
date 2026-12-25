---
'@weasel-js/labkit': patch
---

A routed lens source recovers from a region source that throws on attach.

It tries that source again on the next update, keeps nothing for a lens whose attach failed, and ignores an update after detach.

<!-- entry: fix -->
