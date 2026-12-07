---
'@weasel-js/forge': patch
---

`MountedWorkshop.reloadStory` loads each isolated story's frame afresh from the reloaded file. Under Vite an edit reloads each affected frame once, through the workshop.

<!-- entry: fix -->
