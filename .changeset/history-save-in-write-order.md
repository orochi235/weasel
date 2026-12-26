---
'@weasel-js/history': patch
---

A history saved with a suspended journal and newer edits over it reloads in the order the edits were made, so undoing and redoing it passes only through states the document was in.

A journal that wrote on both sides of a newer edit is saved as one entry per stretch, and the redo stack is left out of such a save.

<!-- entry: fix data -->
