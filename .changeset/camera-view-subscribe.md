---
'@weasel-js/labkit': minor
---

A trial overview's view outline follows a pan or zoom made from outside, even when the overview element is memoized.

Every camera `useCameraView` makes now has `subscribe`, called after each commit that moved its view, and `CameraContextValue.view` declares it, so chrome that nothing re-renders on a pan can redraw: `useEffect(() => camera.view.subscribe?.(redraw), [camera.view])`.

<!-- entry: fix api -->
