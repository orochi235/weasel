---
'@weasel-js/ui': patch
---

An `EffectList` card removed with focus in it hands focus to the next card's own number when cards have no remove button, rather than dropping it to the page, and never to a control in a list nested in that card's body.

<!-- entry: fix -->
