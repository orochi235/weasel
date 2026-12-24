---
'@weasel-js/path-tools': major
---

`constraintLinkNode` requires a `pose` in a scene whose poses are not boxes

`pose` still defaults to an empty box where a `RectPose` is one of the scene's poses, `constraintLinkNode<unknown>`
included. A call typed for any other pose, such as a polygon or a 3D pose, now has to pass one:

```ts
constraintLinkNode<PolygonPath>({ layer, nodes, constraint, pose: polygonFromPoints([{ x: 0, y: 0 }]) });
```

`ConstraintLinkNodeOptions` is now a type alias rather than an interface.

<!-- entry: breaking fix -->
