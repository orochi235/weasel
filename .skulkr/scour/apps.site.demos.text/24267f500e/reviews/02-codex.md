# apps.site.demos.part5_4 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: SVG round trip, swap and symmetry demos, and text rendering demos.

## Findings

1. **An invalid SVG edit can replace the last good preview with an empty scene.** The parser returns an error result with an empty node list for unreadable input (`packages/svg/src/parse.ts:64`). The demo lowers that result without checking its error, accepts it as loaded because it has a specs array, and resets the scene (`apps/site/demos/SvgDemo.tsx:80`, `:115`). A transient syntax error while typing can clear the last valid preview and its edited scene despite the stated intent to retain it.
