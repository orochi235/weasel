---
'@weasel-js/animator': minor
---

`dropSkinJoints` takes an `heir` that is given each point only the removed joints weighed, so those points keep following the rig

```ts
dropSkinJoints(skin, removed, { heir: 'shoulder' });
```

Without `heir` such points stay unweighted and at rest, as before.

<!-- entry: api fix -->
