---
'@weasel-js/ui': patch
---

Popovers and tooltips take their placement frame out of the host once they close or unmount, so no empty element is left behind to widen a scrolling panel or match selectors such as `:last-child`.

<!-- entry: fix -->
