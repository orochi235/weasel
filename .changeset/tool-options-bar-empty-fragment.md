---
'@weasel-js/ui': patch
---

A `ToolOptionsBar` with no `schema` whose children are a fragment of controls that are all switched off renders nothing, as it does with no children, so the host's row collapses.

<!-- entry: fix -->
