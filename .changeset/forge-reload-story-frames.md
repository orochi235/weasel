---
'@weasel-js/forge': patch
---

`MountedWorkshop.reloadStory` loads each isolated story's frame afresh from the reloaded file, so a host that is not Vite sees the new module too; under Vite an edit reloads each affected frame once, through the workshop.

<!-- entry: fix -->
