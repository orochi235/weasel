---
'@weasel-js/labkit': patch
---

`swapTrial` and a presentation's `enter()` read the focus as it stands when called, so focusing or adding a trial and then swapping or presenting it in one handler acts on that trial.

<!-- entry: fix -->
