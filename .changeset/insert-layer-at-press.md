---
'@weasel-js/core': minor
'@weasel-js/editing': patch
'@weasel-js/diagram': patch
---

A shape drawn on a page of a parallax layer is drawn and stored in that page's plane

`InsertDep.layer(at)` is asked with the press point, and `insertSite` takes a `planeOf` so a page on another plane is found where it shows. The commit's new `InsertEnds.plane` names the plane the drag was measured in, so the kit's dep stores a shape carried onto a page of another plane in that page's. `insertExtentInPlane` carries an insert's extent between planes.

<!-- entry: fix api -->
