---
'@weasel-js/prefs': patch
---

`addNode` refuses a section holding a member whose key the scope it joins already holds, as it refuses such a key on the section itself.

<!-- entry: fix -->
