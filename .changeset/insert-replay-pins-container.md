---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

Changing a polygon's sides from the last-operation panel keeps it in the container it was drawn into

The replay pins the container the first commit landed in through the new `InsertEnds.parent`. When that container is gone or no longer admits the insert, the change is refused and the original stays. `insertSite` takes the pinned container as `parent` and marks a site it cannot use `refused`.

```ts
const site = insertSite(scene, { parent: ends.parent });
if (site.refused) return null;
```

<!-- entry: fix api -->
