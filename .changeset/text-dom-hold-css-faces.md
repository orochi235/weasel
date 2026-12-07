---
'@weasel-js/text-dom': patch
---

An edit's `fontHold` also waits for a face the page defines with CSS `@font-face` that is still loading, rather than showing fallback text at once.

<!-- entry: fix -->
