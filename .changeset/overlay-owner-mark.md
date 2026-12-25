---
'@weasel-js/ui': minor
'@weasel-js/labkit': patch
---

`OverlayOwner` marks the kit overlays opened beneath it with an owner, and `isOwnedOverlay(el, owner)` tells a component's own portaled popovers from unrelated ones.

Every kit overlay root now spreads `useOverlayMark()`, which carries `data-weasel-overlay` as before and, under an `OverlayOwner`, `data-weasel-overlay-owner` listing the owners in scope. All three are exported from `@weasel-js/ui` and `@weasel-js/ui/portal-host`.

<!-- entry: new api -->
