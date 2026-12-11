---
'@weasel-js/font': patch
---

`registerAvailableFonts` and `installedFamiliesIn` leave out a family the browser only draws as another candidate, such as Helvetica drawn as Arial on Windows, so a font menu no longer offers a face the machine does not have.

<!-- entry: fix -->
