---
'@weasel-js/prefs': patch
---

`prefsCss` and `prefsCssAttributes` warn when two paths come out the same property or attribute name (`look.gridGap` and `look.grid.gap` are both `--look-grid-gap`), keep the first, and leave the other out, where the later one used to overwrite it without a word.

<!-- entry: fix -->
