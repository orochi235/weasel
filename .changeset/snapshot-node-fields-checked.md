---
'@weasel-js/core': patch
---

A snapshot's node `page`, `clip`, `units` and `lod` are checked on load, and a null pose is accepted.

A scroll offset that is not finite throws a `RangeError`, and a registry's upgrades run in key order however the registries were merged.

<!-- entry: fix -->
