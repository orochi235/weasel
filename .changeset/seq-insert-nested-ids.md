---
"@weasel-js/diagram": patch
---

`insertStep` refuses a fragment when a step inside it reuses an id the sequence already has, or another step in it has.

<!-- entry: fix -->
