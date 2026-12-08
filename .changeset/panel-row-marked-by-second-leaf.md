---
'@weasel-js/ui-canvas': patch
'@weasel-js/ui': patch
---

A paired row marked through its second field, such as Position through `pose.y`, counts as marked when pressed in a `SelectionPanel` or `PrefsForm`, so a press on it among several marked rows waits for its click rather than replacing the marks at once.

<!-- entry: fix -->
