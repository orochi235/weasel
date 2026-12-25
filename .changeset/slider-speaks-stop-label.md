---
'@weasel-js/ui': patch
---

A `Slider` thumb resting on a labeled stop speaks that stop's label as its `aria-valuetext` when it has no `valueText` and the slider no `display`

Assistive technology announced bare numbers on a slider whose stops carry names. An explicit `valueText`, an endless end's word, or `display` still win, in that order.

<!-- entry: fix behavior -->
