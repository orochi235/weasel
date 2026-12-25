---
'@weasel-js/ui': patch
---

A nested `PropertyPanel` with `selectable={false}` turns text selection off inside a selectable or debug panel

The nearest panel that sets `selectable` decides for its contents; one that leaves it unset takes the outer panel's.

<!-- entry: fix -->
