---
"@weasel-js/text-dom": patch
---

A text edit moved to another container from inside `onInput` can undo the change that triggered the move, whether it was typing, a paste, a restyle, or the end of a composition.

<!-- entry: fix -->
