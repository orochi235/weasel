---
'@weasel-js/core': patch
---

`subscribeToSources` undoes the subscriptions it already made when a later source throws on subscribe, and unsubscribes every source even when one throws on unsubscribe.

<!-- entry: fix -->
