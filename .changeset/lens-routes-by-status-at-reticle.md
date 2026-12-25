---
'@weasel-js/labkit': minor
---

A lens over a region whose source cannot answer shows the enclosing region's or the fallback's, and a Pixels lens over a DOM-only trial falls back to Live with its reason.

`LensSource.status(at?)` takes the lens asking (`{ lensId, reticle, doc? }`), and a new optional `producesAt(at)` says what a source makes for that lens. `sourceStatus`, `captureStatus`, `readoutStatus`, `resolveSource`, `shownSource`, `useLensResolution` and `useShownSource` take the same optional `at` last. A routed Revision or Reference source over a DOM delegate gets one cell and offers no capture.

<!-- entry: api fix -->
