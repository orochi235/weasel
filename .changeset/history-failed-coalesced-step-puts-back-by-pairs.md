---
'@weasel-js/history': patch
---

An undo or redo that throws partway through a coalesced entry puts back only the edits it reached, with their replay memory

The ops it moved are put back through the entry's recorded pairing, each partner handed its memory first, and an edit the step never reached is left as it is.

<!-- entry: fix -->
