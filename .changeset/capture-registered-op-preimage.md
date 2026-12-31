---
"@weasel-js/core": minor
---

Registered scene ops can restore receiver-local values when replay fails.

Supply a `preimage` handler for an op that replaces an absolute value outside the scene. Return the payload its inverse should use to restore that value.

<!-- entry: new api fix -->
