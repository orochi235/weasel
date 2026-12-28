---
'@weasel-js/text-tools': minor
---

`useSceneTextEdit`'s `onEnd` takes a second argument, `wrote`: whether the edit changed the scene.

It is `false` for an edit canceled, closed with its text as it was, or refused by a lock. The `<SceneCanvas textEditor>` options take the same `onEnd`.

<!-- entry: api -->
