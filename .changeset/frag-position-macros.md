---
'@weasel-js/renderer': patch
---

A custom GLSL shader that hides a scaled or uncorrected `gl_FragCoord` read behind a macro is drawn at full-buffer coordinates, as an unhidden one is

The fragment-origin check now reads the source after the preprocessor, so a macro can no longer pass a read it would refuse written out.

<!-- entry: fix visual -->
