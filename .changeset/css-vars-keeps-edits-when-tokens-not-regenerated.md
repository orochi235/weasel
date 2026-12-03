---
'@weasel-js/forge': patch
---

A CSS Vars save whose tokens were not regenerated keeps the trial's edits in view.

Saving again goes through, rather than calling the file changed since the page loaded.

<!-- entry: fix -->
