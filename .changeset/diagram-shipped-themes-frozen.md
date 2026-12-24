---
"@weasel-js/diagram": patch
---

The themes in `DIAGRAM_THEMES` are frozen all the way down, so changing one throws instead of changing others.

Start a theme of your own from `forkTheme(theme)`, which gives a copy you can write to.

<!-- entry: fix behavior -->
