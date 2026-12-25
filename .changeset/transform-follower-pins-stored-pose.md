---
"@weasel-js/core": major
"@weasel-js/diagram": patch
"@weasel-js/plot": patch
---

A transform follower that puts a dragged node back at its stored pose previews it there, as the commit leaves it.

`TransformPreviewNode.pose` is now optional: a follower that changes only a node's data leaves it out. A stored pose given for a node the drag or an earlier follower poses now pins the node there, where before it was ignored, so a data-only follower that answered the node's stored pose has to drop it. `WrittenNode` gains `posed`, whether the ops write the node's pose.

```ts
// before
return [{ id, pose: node.pose, data: next }];
// after
return [{ id, data: next }];
```

<!-- entry: fix api breaking -->
