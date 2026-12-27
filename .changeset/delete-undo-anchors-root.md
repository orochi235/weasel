---
"@weasel-js/core": patch
---

Undoing a delete puts the node back before the sibling that stayed, where the next one went with it, instead of after the last sibling once earlier ones are gone.

<!-- entry: fix -->
