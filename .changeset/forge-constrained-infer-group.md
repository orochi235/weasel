---
'@weasel-js/forge': patch
---

The API panel parenthesizes a constrained `infer` inside an array, union, intersection, or type operator, so `(infer U extends string)[]` keeps its meaning.

<!-- entry: fix -->
