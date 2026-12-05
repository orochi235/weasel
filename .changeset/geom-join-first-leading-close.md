---
'@weasel-js/geom': patch
---

`joinPaths` drops the first part's leading closes as it drops a later part's. A first part that opened with a close and was re-measured from the joined origin gained an `M` before that close, which drew a dot.

<!-- entry: fix -->
