---
'@weasel-js/labkit': patch
---

A lab's declared `lab` or `view` menu keeps its own `showIf` and `enableIf` once merged with the built-in one, so the condition hides or disables the whole menu, built-in rows included, where before it was dropped.

<!-- entry: fix -->
