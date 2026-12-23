---
"@weasel-js/ui": patch
---

A drag on an `InlineRange` canceled with Escape sends nothing more to its native `onInput` or `onChange`. That holds as the browser drags on and at the release.

<!-- entry: fix -->
