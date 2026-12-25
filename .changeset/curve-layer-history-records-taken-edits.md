---
'@weasel-js/ui': patch
---

The layered curve editor's undo records only edits its consumer takes, and undoing one leaves later changes to other layers alone

An edit the controlled consumer declines no longer drops what is left to redo or takes one of the 100 undo slots. A step holds the layers the edit changed, the edited one and any the consumer updated with it.

<!-- entry: fix behavior -->
