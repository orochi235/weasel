---
'@weasel-js/geom': patch
---

Constraint checks on float32 paths no longer allow rounding that cancels, as on an anchor read through two views of its path

A coordinate a constraint reads more than once is allowed its storage rounding once, by what its readings add up to.

<!-- entry: fix -->
