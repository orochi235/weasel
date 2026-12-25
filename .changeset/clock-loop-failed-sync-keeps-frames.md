---
'@weasel-js/clock': patch
---

`useClockLoop` keeps asking for frames for a playing clock whose sync threw, so a single bad frame no longer strands the only clock playing.

<!-- entry: fix -->
