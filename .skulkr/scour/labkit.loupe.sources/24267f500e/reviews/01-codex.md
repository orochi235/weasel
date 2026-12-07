# labkit.loupe_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked source resolution, capture sizing and lifetime, frame cells, pixel sampling, and DOM, scene, and stack sources.

## Findings

- **A canvas in another document can be sampled against the wrong box** (low). `packages/labkit/src/loupe/sourceLens.ts:47` uses the current realm's `HTMLCanvasElement` to decide whether a canvas is connected and can be measured. A connected canvas from a same-origin iframe can fail that check. The fallback uses the entire host box or the backing-store size, so an offset or CSS-scaled canvas can magnify or sample the wrong pixels.
- **A mounted scene lens can stop following its camera permanently** (low). `packages/labkit/src/loupe/sources/sceneSource.tsx:100` drops its frame loop when the scene spec is temporarily null or its view becomes a plain value. If the same source later supplies a camera getter, updating the attached cell does not restart the loop. Subsequent camera changes outside React can leave the lens showing an outdated view until it reattaches.
