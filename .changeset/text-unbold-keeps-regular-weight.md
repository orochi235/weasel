---
'@weasel-js/text': minor
'@weasel-js/text-dom': patch
---

Turning Bold off over a selection keeps the regular weight a run already has, 500 say, rather than resetting it to the node's.

`unboldOverRange` takes bold off a range run by run; `setFlagOverRange` and the text edit's Bold off go through it.

<!-- entry: fix api -->
