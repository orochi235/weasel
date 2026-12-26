---
'@weasel-js/ui': patch
---

`CycleButton` keeps its full `aria-label` name, such as `Theme: Auto — click for Light`, while the element its `aria-labelledby` names is not on the page.

<!-- entry: fix -->
