---
'@weasel-js/quantity': patch
---

A value whose display kind is not registered shows as a default `decimal`, without the missing kind's options. Options such as `places: 'auto'` made `present`, `partsOf`, and `parseAs` throw; `infinity` and `tones` still apply.

<!-- entry: fix -->
