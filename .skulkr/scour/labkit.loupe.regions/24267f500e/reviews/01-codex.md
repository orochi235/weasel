# labkit.loupe_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked canvas lens drawing, region registration and source routing, hit testing, presets, and related styles and stories.

## Findings

- **An unavailable inner region can mask a working lens source** (low). `packages/labkit/src/loupe/regions/routedSource.ts:41` stops at the first region with a source of the requested kind without checking its status. The routed source can report itself available because an enclosing region or its fallback can draw. Over the inner region it still attaches the unavailable source, leaving the lens without the content that the working source could show.
