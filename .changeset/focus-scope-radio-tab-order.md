---
'@weasel-js/ui': patch
---

`createDomFocusScope` enters a radio group with none checked at its first radio in tab order, so a group member with a positive `tabindex` takes the group's stop going forward.

<!-- entry: fix -->
