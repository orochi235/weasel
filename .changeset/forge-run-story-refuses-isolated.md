---
'@weasel-js/forge': patch
---

`runStory` refuses an isolated story with a load fault naming its `isolate` reason, since the test page is not the document of its own it asks for.

<!-- entry: fix behavior -->
