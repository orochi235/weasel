---
'@weasel-js/registry': patch
---

A child `ExtensionRegistry` that took an id over keeps the equivalent value its parent registered and dropped again in the same tick, in `get` and `entries` alike

<!-- entry: fix -->
