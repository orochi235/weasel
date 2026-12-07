---
'@weasel-js/ui': patch
---

A bare `Popover` portals into an `OverlayPortalProvider` mounted inside another overlay, as the other weasel overlays there do, rather than into the outer overlay's container.

`OverlayPortalProvider` now sets React Aria's portal container too, so React Aria's own overlays rendered below one portal into its container as well.

<!-- entry: fix behavior -->
