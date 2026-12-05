---
'@weasel-js/geom': patch
---

`joinPaths` gives a part that opens with a drawing command an `M` at its own start, so it no longer draws on from where the part before ended, and drops a later part's leading closes, which closed the part before. `originFor` halves a path's bounds before adding them, so points near the top of the double range no longer get an infinite origin.

<!-- entry: fix -->
