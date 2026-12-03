---
'@weasel-js/theme': patch
---

A lightness ramp with `lightness` or `curve` outside 0 to 1 is reported as invalid, rather than clipping its end steps to white or black.

<!-- entry: fix -->
