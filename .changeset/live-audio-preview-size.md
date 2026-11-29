---
"@weasel-js/diagram": minor
---

Live audio previews draw at the look's preview size, through a new `previewSize` option.

`createLiveAudioRunner`, `useLiveAudioRunner` and `useFollowAudioRunner` take it, and a runner's `setPreviewSize` changes it from the next frame.

`previewSize` is a square's side or a `{ width, height }`, as `RunRowOptions.previewSize`; it defaults to `PREVIEW_SIZE`. Pass the same value the look gets:

```tsx
useLiveAudioRunner({ engine, pipeline, previews: 'scope', previewSize: { width: 160, height: 48 } });
```

<!-- entry: fix api -->
