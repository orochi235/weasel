---
'@weasel-js/ui-input': major
---

A stepped `rangeSweep` reaches an end its steps land on after float rounding (10 to 10.1 by 0.1), and `framesSweep` shows a run's last frame once.

Such a sweep now yields one more step (its end) than before, and `framesSweep` one fewer at a run's end; code that counted or indexed its steps sees the new length.

<!-- entry: breaking fix -->
