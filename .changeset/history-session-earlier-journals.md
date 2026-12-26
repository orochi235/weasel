---
'@weasel-js/history': patch
---

Discarding a session takes back what a journal opened before it wrote since, and keeps what that journal had made earlier as an undo entry.

`discard()` throws while such a journal is suspended with an edit made since the session began: commit or cancel it first.

<!-- entry: fix -->
