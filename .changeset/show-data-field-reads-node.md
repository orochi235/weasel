---
'@weasel-js/core': major
---

A data field animation shows nothing on a deleted node, and a node loaded under a moving node's id shows only its own fields

`showDataField` now takes the scene's `get` and optional `incarnation` beside `overrides`, so it can tell whose fields it holds; a `Scene` already has both. `restDataField` takes an optional `{ incarnation }`, and given a scene with `get` it drops every field shown for a node no longer under the id.

```ts
showDataField({ overrides }, id, lens, value);       // no longer compiles
showDataField(scene, id, lens, value);               // pass the scene
```

<!-- entry: breaking fix -->
