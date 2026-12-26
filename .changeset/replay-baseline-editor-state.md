---
'@weasel-js/replay': major
---

A recording's baseline can carry the mode's return tool, the entered group, the selected anchors, the symmetry group, preferences, and guides.

`RecordingBaseline` gains optional `returnTool`, `enteredGroup`, `anchors`, `symmetry`, `prefs` and `guides`
(`RecordedGuide`), so a host replays under the editor state its input depends on. `deserializeRecording` refuses a
file that names one of them in the wrong shape, where it used to ignore the field:

```ts
const baseline: RecordingBaseline<View> = { version: 2, scene, view, returnTool: 'select', guides: [{ id: 'g', axis: 'x', offset: 40 }] };
```

<!-- entry: breaking api data -->
