---
'@weasel-js/core': patch
---

`legalSelection` returns the same view for each rule it is given over one selection api, so two rules over one api no longer trade a fresh view every call.

<!-- entry: fix -->
