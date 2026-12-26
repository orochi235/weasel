---
"@weasel-js/svg": patch
---

An imported shape keeps the paint it inherits through a clip, and stays unstroked in a group whose stroke is `none`. `parseSvg` gives such a group a `stroke` whose `paint` is `{ kind: 'none' }`, where it had none.

<!-- entry: fix visual -->
