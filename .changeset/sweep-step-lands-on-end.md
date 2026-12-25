---
'@weasel-js/ui-input': patch
---

A stepped `rangeSweep` reaches an end its steps land on after float rounding (10 to 10.1 by 0.1), and `framesSweep` shows a run's last frame once.

<!-- entry: fix -->
