---
'@weasel-js/geom': major
---

`solveConstraints` gets past more stopping points that are not solutions, and `conflictingConstraints` no longer reports them as conflicts

A failing group of constraints is solved again from its segments turned a little, then from its free anchors and curve parameters moved a little off where the solve stopped, whatever its constraint kinds: two equal lengths pulling an anchor along their line, a segment opened from nothing onto the wrong direction, and an anchor on a cubic at a point where the curve stops now solve.

<!-- entry: fix -->
