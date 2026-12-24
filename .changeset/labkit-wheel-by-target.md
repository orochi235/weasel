---
"@weasel-js/labkit": major
---

A wheel over an annotation reaches the camera its target is on, not the camera of the trial used last.

Breaking for code that provides or reads `CameraWheelContext` itself: it holds a `CameraWheels`, made by
`createCameraWheels()`, in place of the `CameraWheelSlot` type, and a wheel goes in with the element it is over.

```ts
// Before
slot.current?.(event);
// After
cameras.forward(event, target);
```

A target that is neither on a camera nor around one drives none.

<!-- entry: breaking fix -->
