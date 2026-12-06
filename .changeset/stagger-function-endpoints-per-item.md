---
'@weasel-js/animator': patch
---

The stagger builder's per-item options type a function as the per-item form only, as it runs: a function-valued `from` or `to` is given as `(item, i) => fn`.

<!-- entry: fix -->
