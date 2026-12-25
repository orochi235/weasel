# icons — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered icon names and specs, generated exports, registration and variants, React subscriptions, and mark compositing. Compared candidates with the existing icon defects.

## Single-quoted SVG attributes can leave gaps in an icon mark's cutout

Low severity. Confirmed by source inspection in `packages/icons/src/mark.ts` at `markLayers`. The silhouette rewrite recognizes only exact double-quoted spellings of the relevant attributes. A custom glyph using the equivalent single-quoted SVG spelling keeps its hollow fill or its disabled stroke in the cut layer. The subject can then show through the mark or lack the intended clearance even though the same glyph draws normally by itself. Handle equivalent SVG attribute spellings when constructing the silhouette.
