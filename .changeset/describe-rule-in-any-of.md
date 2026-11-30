---
'@weasel-js/routing': patch
---

`describeRule` writes an `{ in: [...] }` list joined with `|`, as in `capability:in(edits-page|edits-anchors)`, so it no longer reads like a capability array that needs every tag.

<!-- entry: fix -->
