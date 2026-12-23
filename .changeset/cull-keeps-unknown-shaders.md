---
"@weasel-js/renderer": patch
---

`cullDrawCommands` without a `lookup` keeps an `effects` or `retain` group holding a custom shader. An off-screen one so reaches the renderer, unless its own clip rules it out.

<!-- entry: fix -->
