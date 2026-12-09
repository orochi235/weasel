---
'@weasel-js/forge': patch
---

A story capture taken while an idle capture browser is still closing waits for it to close rather than starting a second Chromium, and closing the dev server waits for that close too.

<!-- entry: fix -->
