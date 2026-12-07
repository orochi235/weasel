---
'@weasel-js/animator': minor
---

`setJointWeights` takes an `heir`, which takes what a point's only joint gives up as it is lowered. The point then follows the heir rather than snapping back to the joint.

```ts
setJointWeights(skin, count, 'forearm', brushed, { heir: 'upperArm' });
```

<!-- entry: fix api -->
