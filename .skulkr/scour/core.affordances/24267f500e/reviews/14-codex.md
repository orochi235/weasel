## The isolation documentation promises that icon registries are isolated
- where: packages/core/src/WeaselProvider.tsx:17 (WeaselProviderProps)
- scenario: Mount a parent WeaselProvider with icons and an isolated child without icon props. The child's icons still resolve against the parent's registry, as covered by WeaselProvider.test.tsx. The public prop documentation says isolated providers share nothing at all and the component overview says all providers mount unconditionally under isolate. Both should describe the intentional icon exception so callers know when they must supply an icon table.
- evidence: read
- severity: low
- fix:
- size: line
- cause: isolation documentation overstates the scope
- confidence: sure

## Visible path-edit extension widgets lose their hit targets when only selection chrome is removed
- where: packages/core/src/affordances/pathAnchors.ts:242 (extensionParts)
- scenario: In a SceneCanvas configured with layers.selectionOverlay: null, leave the path-editing overlay and its caps enabled and edit a path with a fillet widget. The overlay paints the widget because it checks path-edit.anchors and path-edit.fillets. The part passes its extra chrome id to the hit walk, where buildAffordanceAt applies the selection-overlay gate to every id other than path-edit.anchors, so the drawn widget cannot be grabbed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/affordances/hitAffordanceRegions.ts
- size: design
- cause: region visibility loses the parent affordance's overlay identity
- confidence: sure

## A segment drag can start on a different segment after the path changes between press and drag
- where: packages/core/src/affordances/pathAnchors.ts:202 (segments.regions)
- scenario: Press the middle of an edited path's segment, then let another view or a keyboard action replace that path under the stationary pointer before crossing the drag threshold. The segment binding records only the target id. bendSegmentAction resolves segmentUnder against the replacement geometry when the drag starts and can bend a different segment, while the anchor binding captures the pressed path so the corresponding anchor drag can decline.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/bendSegment.ts
- size: function
- cause: segment binding omits the press-time path snapshot
- confidence: likely

## An exclusive region claim works in a registered layer and is silently dropped by canvas chrome
- where: packages/core/src/affordances/types.ts:149 (AffordanceRegion)
- scenario: Declare a custom region with strength: 'exclusive' and claimedKinds, then install it through a FeaturePreset's selectionChrome affordances. buildAffordanceAt unconditionally emits a shared hit, allowing a gesture that the region claims to reach another binding. The same region installed through composeAffordanceLayer forwards the exclusive claim and its gesture filter.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: line
- cause: canvas chrome conversion hard-codes shared strength
- confidence: sure

## A filleted corner can claim a segment drag that Bend Segment then refuses
- where: packages/core/src/affordances/pathAnchors.ts:200 (segments.regions)
- scenario: At 1×, edit a polygon with a large round fillet, such as a 50-unit fillet at the top-left of a 200×200 square. A press near the arc midpoint, roughly (15,15), can hit the rounded outline outside the anchor and widget targets. The outline hit resolves the corner spec, but Bend Segment's segmentUnder searches the original straight anchor-to-anchor edges, both about 15 px away. The dispatcher can classify the point as a segment and turn down selection move while Bend Segment finds nothing to bend. The reverse disagreement occurs on the removed straight edge near the corner.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/segmentUnder.ts, packages/path-tools/src/pathEdit/bendSegment.ts
- size: design
- cause: segment classification and action use different corner geometry
- confidence: sure

## Files read

packages/core/src/WeaselProvider.tsx
packages/core/src/affordances/annulusPaint.ts
packages/core/src/affordances/composeAffordanceLayer.ts
packages/core/src/affordances/hitAffordanceRegions.ts
packages/core/src/affordances/index.ts
packages/core/src/affordances/pathAnchors.ts
packages/core/src/affordances/types.ts
packages/core/src/icons.gen.ts

<!-- done: 5 findings, files read: 8 -->
