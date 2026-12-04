---
'@weasel-js/core': major
---

`<SceneCanvas>` takes its selection options as `selection`, the prop that already took a `SelectionApi`; `selectionOptions` is gone.

`selection` reads as an api when it has methods, and as the options a preset builds the canvas's own selection with otherwise. A canvas handed an api no longer seeds the scene from options passed beside it: seed the api instead.

```tsx
// before
<SceneCanvas scene={scene} selectionOptions={{ mode: 'multiple' }} />
// after
<SceneCanvas scene={scene} selection={{ mode: 'multiple' }} />
```

<!-- entry: breaking api -->
