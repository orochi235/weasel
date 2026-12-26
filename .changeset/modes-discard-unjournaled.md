---
'@weasel-js/modes': major
---

Discarding an unjournaled soft mode puts the document, the selection, and the history back as they stood at entry

The mode machine now discards through `History.beginSession`. An edit a listener reacts to, a restore, an op that changed nothing, a capped branch history, and a redo entry with its saved selection are all taken back or put back exactly.

<!-- entry: fix -->
