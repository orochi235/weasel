---
'@weasel-js/kernel3d': patch
---

A 3D move, insert, and ground grid snap follow the world's `up` as it stands when each gesture runs, so a host that changes `up` after building its deps moves and inserts on the ground the camera turns about.

<!-- entry: fix -->
