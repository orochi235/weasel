---
'@weasel-js/loupe': minor
'@weasel-js/hud': minor
'@weasel-js/labkit': minor
---

A loupe's aim takes a third mode, `'glass'`, which aims at the lens's own center so the lens shows what it sits over, and labkit's `LensAim` is now that same `LoupeAimMode`.

`createLoupeModel({ aimMode: 'glass' })` and `setAimMode('glass')` aim there; `aimAt` takes a point only under `'follow'`. Switching mode leaves the aim where it stands. hud's `LoupeAimMode` re-export widens with it.

<!-- entry: api -->
