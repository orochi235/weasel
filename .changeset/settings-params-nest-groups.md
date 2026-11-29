---
'@weasel-js/routing': patch
---

A grouped `ActionSettings` field with no `params` of its own triggers its action with the value nested at its path (`{ stroke: { width } }`), the shape `read` returns, instead of a dotted key.

<!-- entry: fix -->
