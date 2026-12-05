---
'@weasel-js/core': patch
---

A tiled layer drawn live through its stale tiles while an edit goes on draws over the tile spots on screen those tiles show in, and leaves out every quad in those spots, where it drew over each stale tile's whole box and left out only that tile's quads. A coarse stand-in no longer spills the live draw onto clean finer tiles inside it, a finer tile fading in over it no longer paints translucent content twice, and the quarter-of-the-screen cap counts spots, so a stand-in filling most of the screen no longer draws the layer live.

<!-- entry: fix -->
