---
"@weasel-js/diagram": minor
---

An `avoid` connector with no stored route is rerouted, and its labels are kept clear, along the line it is drawn with.

A host that builds its own `AvoidInput` can give each `AvoidEnd` two new optional fields for this: `box`, the shape's box as the connector is drawn against it, and `sites: true` where `ports` are the places of one named port. Without `box`, the router aims at the middle of the end's ports. `avoidSceneInput` and `createSpecRouter` fill both in.

`siteToward` takes any objects with a `point` and a `normal`, the new `PlacedPort` type, and answers one of them.

<!-- entry: fix api -->
