---
'@weasel-js/animator': minor
---

`setJointWeights` takes an `heir` option: where it lowers the only joint weighing a point, the heir takes what that joint gives up, so the point follows the heir rather than snapping back to the joint.

```ts
setJointWeights(skin, count, 'forearm', brushed, { heir: 'upperArm' });
```

<!-- entry: fix api -->
