---
'@weasel-js/svg': patch
---

CSS and SMIL export write an imported display animation as none and inline, and a solid dash key as none, so they toggle and clear as the clip does.

<!-- entry: fix data -->
