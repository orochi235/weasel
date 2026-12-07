---
"@weasel-js/plot": patch
---

A gitgraph commit with no id never takes an id a later command gives, so clearing an earlier commit's id no longer stops the graph at a later `#0`.

<!-- entry: fix -->
