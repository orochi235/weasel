---
"@weasel-js/devtools": patch
---

`@weasel-js/devtools/protocol` no longer loads `@weasel-js/core` at runtime; the page answers a `set-overlays` naming an unknown feature with an error reply.

<!-- entry: fix -->
