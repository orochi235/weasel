---
'@weasel-js/animator': patch
---

A timeline that ends or is canceled lets go of every target it holds, and tells its playback listeners, even when one target's setter throws as it lets go; the throw still reaches whoever canceled.

<!-- entry: rank=-5 fix -->
