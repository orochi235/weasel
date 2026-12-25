---
'@weasel-js/labkit': minor
---

A lens falls back past a region whose source cannot answer, so a Pixels lens over a DOM-only trial shows Live and says why.

`LensSource.status(at?)` takes the lens asking (`{ lensId, reticle, doc? }`), and a new optional `producesAt(at)` says what a source makes for that lens. `sourceStatus`, `captureStatus`, `readoutStatus`, `resolveSource`, `shownSource`, `useLensResolution` and `useShownSource` take the same optional `at` last. A routed Revision or Reference source over a DOM delegate gets one cell and offers no capture.

<!-- entry: api fix -->
