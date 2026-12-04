---
'@weasel-js/symmetry': minor
---

`useSymmetrySession(scene, spec, page)`, from the new `@weasel-js/symmetry/react` subpath, switches live symmetry on and off as session state.

`toggle()` turns it on into the scene's first top-level symmetry group, or one made at the center of `page`, and off again. It turns off by itself when that group leaves the scene, and Undo and Redo never turn it back on. Changing `spec` turns the held group rather than making another. Mount the returned `controller.contribution` on the canvas.

<!-- entry: api new -->
