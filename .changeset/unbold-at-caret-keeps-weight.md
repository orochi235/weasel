---
"@weasel-js/text": minor
"@weasel-js/text-dom": patch
---

Turning bold off at a caret keeps the regular weight of the run it is in, as turning it off over a selection does.

`unboldPatch` takes the run as an optional second argument, and answers with that run's own weight where it is regular.

<!-- entry: fix api -->
