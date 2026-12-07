---
'@weasel-js/labkit': minor
---

A camera that mounts while another trial camera is in use no longer takes the lab's zoom controls until it is used itself.

`CameraRegistry.register` and the `CameraPublishContext` function take `{ idle: true }` (`CameraPublishOptions`) for a camera nobody has used yet, which goes live under every camera published without it.

<!-- entry: fix api -->
