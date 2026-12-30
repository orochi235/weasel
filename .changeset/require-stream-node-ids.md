---
"@weasel-js/core": major
---

Scene sources must provide a stable ID for every node.

Set the ID on every spec returned by `SceneSource.load`. A cell containing a spec without an ID is reported through `onError` before any of its nodes are added. `StreamNodeSpec` is the exported type of such a spec.

<!-- entry: rank=10 breaking fix -->
