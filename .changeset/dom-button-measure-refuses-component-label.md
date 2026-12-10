---
'@weasel-js/ui': patch
---

`domButton.measure` throws, naming the component, when a label holds a component whose rendered text it cannot read and no `labelText` gives that text, rather than measuring the label as empty.

<!-- entry: fix behavior -->
