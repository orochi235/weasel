---
'@weasel-js/labkit': patch
---

An `f.value` inside `f.object`, `f.list`, `f.map`, or `f.union` takes its kind from the lab's rules, as a top-level one does, and throws only when no rule can infer it.

<!-- entry: fix -->
