---
'@weasel-js/diagram': patch
---

The effect editor's double-click on a cluster's title opens its name field again on a canvas with no mode registry.

Now that such a canvas has a rule context, the dispatcher ranks an action with an `eligible` rule ahead of one without in a tie, and the ungated rename lost the double-click. `diagram.renameCluster` is now gated on the `scene.edit` capability, so a mode that bars editing also bars renaming.

<!-- entry: fix behavior -->
