---
'@weasel-js/svg': patch
---

An imported stylesheet's `@layer` takes any CSS identifier as a name, `--theme` and escaped spellings such as `th\65 me` included, so the rules in that layer apply.

<!-- entry: fix -->
