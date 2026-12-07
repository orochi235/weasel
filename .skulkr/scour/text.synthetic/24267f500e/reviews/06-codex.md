## Negative tracking can duplicate decoration geometry across clusters
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: In an underlined line with visual pen positions 0, 10, 5 and a final pen at 15, such as three letters with a narrowly spaced middle run, the first cluster gets the rule from 0 to 10 and the third gets it from 5 to 15. The same original rule segment from 5 to 10 is emitted twice. A text-on-path caller can paint it twice or bend the two copies differently. The rule should be partitioned into pieces without duplicating any of it.
- evidence: read
- severity: medium
- size: function
- cause: independent clipping to overlapping slots after a backward advance
- confidence: sure

## Loading text outlines skips an idle outline-only substitute family
- where: packages/text/src/textToPath.ts:77 (facesOf)
- scenario: Under the substitute policy, request an unregistered family and set an outline-only default family whose registered source is still idle. The font resolver reports a pending miss under the requested family until the default face parses. Both passes of loadTextOutlines therefore ask for the unregistered family and never start the default source. Awaiting the helper still leaves textToPath throwing, although the configured substitute has loadable outlines.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: pending substitution hides the target face identity
- confidence: sure

## Outline extraction can silently omit a fallback letter until its atlas bake lands
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: Set text in an atlas face with loaded outlines, then include a curly quote absent from the baked charset. If canvas fallback supplies the quote under the requested variant and that variant has no outline source, the first extraction skips it while its bitmap is queued. The same extraction throws no-outlines after the bitmap lands. Both calls should report the unavailable outline instead of the first returning a partial path that a caller can commit.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: missing-outline detection depends on atlas-quad readiness
- confidence: sure

## Curved RTL labels mirror brackets twice
- where: packages/text/src/visualGraphemes.ts:39 (visualGraphemes)
- scenario: Render a curved label containing `(א)` under inherited RTL direction with bidi registered. The helper returns `)` for the rightmost span and `(` for the leftmost. Each span renders its neutral bracket under RTL again, so the browser mirrors those glyphs a second time and the visible brackets face outward.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/CurvedLabel.tsx, packages/ui/src/components/Along/CurvedLabel.module.css
- size: line
- cause: pre-mirrored punctuation passed to browser bidi in separate RTL spans
- confidence: sure

## Canvas shorthand can resolve a relative weight differently from scene layout
- where: packages/text/src/textStyle.ts:286 (fontString)
- scenario: Pass the resolved style for `fontWeight: 'bolder'` to fontString. Scene run resolution uses 700, while the shorthand leaves bolder for the canvas to resolve relative to its element. On a canvas inheriting weight 700, the shorthand can select 900, so measuring or drawing with it uses a different face from the scene.
- evidence: read
- severity: low
- fix: packages/text/src/runs/resolveRuns.ts
- size: function
- cause: CSS shorthand bypasses the scene's weight normalization
- confidence: sure

## Synthetic bold can leave a hole after its counter should close
- where: packages/text/src/syntheticBold.ts:46 (emboldenGlyph)
- scenario: Give a synthetic-bold atlas glyph a circular counter whose radius is well below the outward growth, for example a tiny counter in a heavy display face. The inward offset of that counter passes through its center. The offset points form a smaller loop on the opposite sides, still with the hole's winding. Merging the nonzero offset keeps that hole, though moving the distance-field edge by more than the counter's radius fills the whole counter.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/growRegion.ts
- size: design
- cause: offset-contour winding does not encode the collapse of the counter
- confidence: likely

## Center anchoring misses the x-height midpoint of baseline-shifted text
- where: packages/text/src/textClusters.ts:156 (clustersOf)
- scenario: Give an `x` set at size 100 a run baselineShift of 0.2 and use it with the text-along-path center anchor. The outline is raised 20 units in the cluster's line-relative frame, but middle is the same as for an unshifted glyph. The center anchor consequently places the x-height midpoint 20 units away from the track.
- evidence: read
- severity: medium
- size: line
- cause: glyph-relative midpoint returned in a line-relative frame
- confidence: sure

## Empty styled runs can make empty text fail outline extraction
- where: packages/text/src/textToPath.ts:102 (outlineLayoutInput)
- scenario: Extract outlines from `{ text: '', runs: [{ text: '', fontFamily: 'Unavailable' }] }` under the hard-miss font policy. An empty styled run can carry the typing style of a cleared rich-text node. It survives run resolution, and the face preflight throws before layout, though empty text is documented to return an empty path. The same check blocks visible text if an otherwise outlinable document contains an empty styled run between its visible ones.
- evidence: read
- severity: low
- size: line
- cause: outline preflight checks runs that contribute no characters
- confidence: sure

## Cluster extraction rescans every decoration stretch for every slot
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: Extract a long unwrapped line whose underlined colored spans alternate, such as imported highlighted text. A 10,000-cluster line with one differently painted stretch per cluster performs 100 million rule intersections even though each cluster normally emits one rule. Repeating the extraction during width changes repeats that work on the caller's thread.
- evidence: read
- severity: low
- size: function
- cause: Cartesian scan of slots and full-line decoration rules
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 9 findings, files read: 7 -->
