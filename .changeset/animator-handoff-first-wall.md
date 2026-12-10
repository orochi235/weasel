---
'@weasel-js/animator': patch
---

A compositor run started before the animator's first frame, on a host whose clock is not the document timeline, is placed at its start rather than at its end.

<!-- entry: rank=-5 fix -->
