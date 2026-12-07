---
'@weasel-js/ui': patch
---

Roving toolbars and focus scopes pass over a `visibility: hidden` control in browsers that know `checkVisibility` only by its older `checkVisibilityCSS` option.

<!-- entry: fix -->
