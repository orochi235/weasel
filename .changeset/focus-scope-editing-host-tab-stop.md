---
'@weasel-js/ui': patch
---

`createDomFocusScope` stops on a `contenteditable` editor with no `tabindex`, as Tab does, while editable content nested inside an editor stays part of it.

<!-- entry: fix -->
